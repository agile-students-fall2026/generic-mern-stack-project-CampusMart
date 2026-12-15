import { expect } from "chai"
import { request } from "chai-http"
import { mockUsers } from "./helpers/mockUsers.mjs"
import app from "../app.js"

const password = "test-password"

describe("POST /api/auth/register", () => {
    let restoreUsers

    before(() => {
        restoreUsers = mockUsers()
    })

    after(() => {
        restoreUsers?.()
    })
    
    it("accepts a .edu email", async () => {
        const response = await request.execute(app)
            .post("/api/auth/register")
            .send({ email: "test@nyu.edu", password })

        expect(response.status).to.equal(201)
    })

    it("rejects a .com email", async () => {
        const response = await request.execute(app)
            .post("/api/auth/register")
            .send({ email: "test@example.com", password })

        expect(response.status).to.equal(400)
    })


    it("rejects an email that already has an account", async () => {
        const first = await request.execute(app)
            .post("/api/auth/register")
            .send({ email: "duplicate@nyu.edu", password })

        expect(first.status).to.equal(201)

        const response = await request.execute(app)
            .post("/api/auth/register")
            .send({ email: "Duplicate@NYU.edu", password })

        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal("An account already exists for this email.")
    })

    it("rejects a password shorter than 8 characters", async () => {
        const response = await request.execute(app)
            .post("/api/auth/register")
            .send({ email: "short@nyu.edu", password: "short" })

        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal("Use at least 8 characters and at most 72 bytes for your password.")
    })
})