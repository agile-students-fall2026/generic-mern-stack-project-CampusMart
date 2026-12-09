import { expect } from "chai"
import { request } from "chai-http"
import { mock } from "node:test"
import bcrypt from "bcryptjs"
import app from "../app.js"
import User from "../models/User.js"
import mailer from "../mailer.js"

const email = "reset-test@nyu.edu"
const oldPassword = "old-password"
const newPassword = "new-password"

describe("forgot password and reset password", () => {
    let users
    let sentLinks
    let mocks
    let previousSecret

    beforeEach(async () => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-test-secret"
        users = [new User({ email, passwordHash: await bcrypt.hash(oldPassword, 4) })]
        sentLinks = []

        // stand-ins for MongoDB and email, so nothing leaves the test
        mocks = [
            mock.method(User, "findOne", async query => users.find(user =>
                query.email !== undefined
                    ? user.email === query.email
                    : user.resetTokenHash === query.resetTokenHash && user.resetTokenExpires > query.resetTokenExpires.$gt
            ) ?? null),
            mock.method(User.prototype, "save", async function () { return this }),
            mock.method(mailer, "sendPasswordResetEmail", async (to, link) => { sentLinks.push({ to, link }) })
        ]
    })

    afterEach(() => {
        mocks.forEach(method => method.mock.restore())
        if (previousSecret === undefined) delete process.env.JWT_SECRET
        else process.env.JWT_SECRET = previousSecret
    })

    const forgot = body => request.execute(app).post("/api/auth/forgot-password").send(body)
    const reset = body => request.execute(app).post("/api/auth/reset-password").send(body)
    const login = password => request.execute(app).post("/api/auth/login").send({ email, password })

    async function requestResetToken() {
        await forgot({ email })
        return new URL(sentLinks.at(-1).link).searchParams.get("token")
    }

    describe("POST /api/auth/forgot-password", () => {
        it("emails a reset link to an existing account", async () => {
            const response = await forgot({ email: "  Reset-Test@NYU.edu " })

            expect(response.status).to.equal(200)
            expect(sentLinks).to.have.lengthOf(1)
            expect(sentLinks[0].to).to.equal(email)
            expect(sentLinks[0].link).to.match(/\/reset-password\?token=[0-9a-f]{64}$/)
        })

        it("stores only a hash of the token, with an expiry about an hour away", async () => {
            const token = await requestResetToken()
            const [user] = users

            expect(user.resetTokenHash).to.be.a("string").and.not.equal(token)
            expect(user.resetTokenExpires.getTime() - Date.now()).to.be.within(59 * 60 * 1000, 60 * 60 * 1000)
        })

        it("gives the same answer for an email without an account and sends nothing", async () => {
            const known = await forgot({ email })
            const unknown = await forgot({ email: "nobody@nyu.edu" })

            expect(unknown.status).to.equal(200)
            expect(unknown.body).to.deep.equal(known.body)
            expect(sentLinks).to.have.lengthOf(1)
        })

        it("rejects a missing or invalid email", async () => {
            for (const body of [{}, { email: "not-an-email" }, { email: ["a@nyu.edu"] }]) {
                const response = await forgot(body)
                expect(response.status, JSON.stringify(body)).to.equal(400)
                expect(response.body.error).to.be.a("string")
            }
        })
    })

    describe("POST /api/auth/reset-password", () => {
        it("sets the new password so the user can log in with it", async () => {
            const token = await requestResetToken()
            const response = await reset({ token, password: newPassword })

            expect(response.status).to.equal(200)
            expect((await login(newPassword)).status).to.equal(200)
            expect((await login(oldPassword)).status).to.equal(401)
        })

        it("lets each link be used only once", async () => {
            const token = await requestResetToken()
            await reset({ token, password: newPassword })
            const second = await reset({ token, password: "another-password" })

            expect(second.status).to.equal(400)
            expect((await login(newPassword)).status).to.equal(200)
        })

        it("rejects an expired link", async () => {
            const token = await requestResetToken()
            users[0].resetTokenExpires = new Date(Date.now() - 1000)

            const response = await reset({ token, password: newPassword })
            expect(response.status).to.equal(400)
            expect(response.body.error).to.include("expired")
        })

        it("only accepts the newest link after asking twice", async () => {
            const firstToken = await requestResetToken()
            const secondToken = await requestResetToken()

            expect((await reset({ token: firstToken, password: newPassword })).status).to.equal(400)
            expect((await reset({ token: secondToken, password: newPassword })).status).to.equal(200)
        })

        it("rejects a wrong or malformed token", async () => {
            await requestResetToken()

            for (const token of ["0".repeat(64), "abc", undefined, ["a"]]) {
                const response = await reset({ token, password: newPassword })
                expect(response.status, String(token)).to.equal(400)
            }
        })

        it("rejects a password that is too short", async () => {
            const token = await requestResetToken()
            const response = await reset({ token, password: "short" })

            expect(response.status).to.equal(400)
            expect(response.body.error).to.include("8 characters")
            expect((await login(oldPassword)).status).to.equal(200)
        })
    })
})
