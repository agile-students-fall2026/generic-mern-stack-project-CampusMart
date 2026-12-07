import { mock } from "node:test"
import { expect } from "chai"
import { request } from "chai-http"
import jwt from "jsonwebtoken"
import app from "../app.js"
import Profile from "../models/Profile.js"
import Service from "../Service.js"


const userId = "507f1f77bcf86cd799439011"
const email = "brian@nyu.edu"

describe("/api/profile/me", () => {
    let previousSecret
    let cookie

    before(() => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-test-secret"
        const token = jwt.sign({ email }, process.env.JWT_SECRET, { subject: userId, expiresIn: 60 })
        cookie = `campusmart_session=${token}`
    })

    afterEach(() => mock.restoreAll())

    after(() => {
        if (previousSecret === undefined) delete process.env.JWT_SECRET
        else process.env.JWT_SECRET = previousSecret
    })

    const patch = changes => request.execute(app)
        .patch("/api/profile/me").set("Cookie", cookie).send(changes)

    it("rejects requests that aren't logged in", async () => {
        const get = await request.execute(app).get("/api/profile/me")
        const update = await request.execute(app).patch("/api/profile/me").send({ bio: "Hi" })

        expect(get.status).to.equal(401)
        expect(update.status).to.equal(401)
    })

    it("returns only the logged-in user's services", async () => {
        mock.method(Profile, "findOne", async () => new Profile({ id: 6, user: userId }))
        const find = mock.method(Service, "find", async () => [{ id: 1, userId: 6, title: "Tutoring" }])
        const response = await request.execute(app).get("/api/profile/me/services").set("Cookie", cookie)

        expect(response.status).to.equal(200)
        expect(response.body).to.have.lengthOf(1)
        expect(find.mock.calls[0].arguments[0]).to.deep.equal({ userId: 6 })
    })

    it("returns the logged-in user's profile", async () => {
        const findOne = mock.method(Profile, "findOne", async () =>
            new Profile({ id: 6, user: userId, full_name: "brian", email }))
        const response = await request.execute(app).get("/api/profile/me").set("Cookie", cookie)

        expect(response.status).to.equal(200)
        expect(response.body.full_name).to.equal("brian")
        expect(findOne.mock.calls[0].arguments[0]).to.deep.equal({ user: userId })
    })

    it("creates a profile on the first visit", async () => {
        mock.method(Profile, "findOne", filter =>
            filter ? null : { sort: async () => ({ id: 5 }) })
        mock.method(Profile, "create", async fields => new Profile(fields))
        const response = await request.execute(app).get("/api/profile/me").set("Cookie", cookie)

        expect(response.status).to.equal(200)
        expect(response.body).to.include({ id: 6, full_name: "brian", email })
    })

    it("updates only the allowed fields", async () => {
        const update = mock.method(Profile, "findOneAndUpdate", async (_filter, { $set }) =>
            new Profile({ id: 6, user: userId, full_name: "brian", email, ...$set }))
        const response = await patch({ bio: " New bio ", id: 1, email: "other@nyu.edu" })

        expect(response.status).to.equal(200)
        expect(response.body.bio).to.equal("New bio")
        expect(update.mock.calls[0].arguments[0]).to.deep.equal({ user: userId })
        expect(update.mock.calls[0].arguments[1]).to.deep.equal({ $set: { bio: "New bio" } })
    })

    it("rejects invalid or empty updates", async () => {
        for (const changes of [{ full_name: "   " }, { bio: 123 }, {}, undefined]) {
            const response = await patch(changes)
            expect(response.status).to.equal(400)
            expect(response.body).to.have.property("error")
        }
    })
})
