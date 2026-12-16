import { expect } from "chai"
import { request } from "chai-http"
import { mockUsers } from "./helpers/mockUsers.mjs"
import app from "../app.js"

const email = "logout-test@nyu.edu"
const password = "test-password"

describe("POST /api/auth/logout", () => {
    let restoreUsers
    let previousSecret

    before(async () => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-test-secret"
        restoreUsers = mockUsers()

        const response = await request.execute(app)
            .post("/api/auth/register")
            .send({ email, password })

        expect(response.status).to.equal(201)
    })

    after(() => {
        restoreUsers?.()

        if (previousSecret === undefined) {
            delete process.env.JWT_SECRET
        } else {
            process.env.JWT_SECRET = previousSecret
        }
    })

    it("clears the session cookie", async () => {
        const response = await request.execute(app)
            .post("/api/auth/logout")

        expect(response.status).to.equal(200)
        const cookies = response.headers["set-cookie"] ?? []
        expect(cookies.some(cookie => cookie.startsWith("campusmart_session=;"))).to.equal(true)
    })

    it("ends the session so /api/auth/me is refused", async () => {
        const agent = request.agent(app)
        try {
            await agent.post("/api/auth/login").send({ email, password })
            expect((await agent.get("/api/auth/me")).status).to.equal(200)

            await agent.post("/api/auth/logout")
            expect((await agent.get("/api/auth/me")).status).to.equal(401)
        } finally {
            agent.close()
        }
    })
})