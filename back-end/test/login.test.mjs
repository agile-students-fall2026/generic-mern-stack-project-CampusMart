import { expect } from "chai"
import { request } from "chai-http"
import { mockUsers } from "./helpers/mockUsers.mjs"
import app from "../app.js"

const email = "test2@nyu.edu"
const password = "test-password"

describe("POST /api/auth/login", () => {
    let restoreUsers
    let previousSecret

    before(() => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-test-secret"
        restoreUsers = mockUsers()
    })

    after(() => {
        restoreUsers?.()

        if (previousSecret === undefined) {
            delete process.env.JWT_SECRET
        } else {
            process.env.JWT_SECRET = previousSecret
        }
    })
    
    before(async () => {
        const response = await request.execute(app)
            .post("/api/auth/register")
            .send({ email, password })

        expect(response.status).to.equal(201)
    })

    it("logs in with the correct password", async () => {
        const response = await request.execute(app)
            .post("/api/auth/login")
            .send({ email, password })

        expect(response.status).to.equal(200)
        expect(response.body.user.email).to.equal(email)
    })

    it("rejects the wrong password", async () => {
        const response = await request.execute(app)
            .post("/api/auth/login")
            .send({ email, password: "wrong-password" })

        expect(response.status).to.equal(401)
    })


    it("rejects a request with a missing password", async () => {
        const response = await request.execute(app)
            .post("/api/auth/login")
            .send({ email })

        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal("Enter an email and password.")
    })

    it("normalizes email string", async () => {
        const response = await request.execute(app)
            .post("/api/auth/login")
            .send({ email: "  TEST2@NYU.EDU ", password })

        expect(response.status).to.equal(200)
    })

    it("rejects an email with no account", async () => {
        const response = await request.execute(app)
            .post("/api/auth/login")
            .send({ email: "nobody@nyu.edu", password })

        expect(response.status).to.equal(401)
    })
})