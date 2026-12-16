import { mock } from "node:test"
import { unlink } from "node:fs/promises"
import { expect } from "chai"
import { request } from "chai-http"
import jwt from "jsonwebtoken"
import app from "../app.js"
import Profile from "../models/Profile.js"

const userId = "507f1f77bcf86cd799439011"
const email = "brian@nyu.edu"

describe("/api/profile", () => {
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

    it("rejects requests that aren't logged in", async () => {
        const response = await request.execute(app).get("/api/profile/me")

        expect(response.status).to.equal(401)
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
        const update = mock.method(Profile, "findOneAndUpdate", async (_filter, { $set }) => new Profile($set))
        const response = await request.execute(app)
            .patch("/api/profile/me").set("Cookie", cookie)
            .send({ bio: " New bio ", id: 1, email: "other@nyu.edu" })

        expect(response.status).to.equal(200)
        expect(update.mock.calls[0].arguments[0]).to.deep.equal({ user: userId })
        expect(update.mock.calls[0].arguments[1]).to.deep.equal({ $set: { bio: "New bio" } })
    })

    it("saves a major and contact info", async () => {
        const update = mock.method(Profile, "findOneAndUpdate", async (_filter, { $set }) => new Profile($set))
        const response = await request.execute(app)
            .patch("/api/profile/me").set("Cookie", cookie)
            .send({ major: " Computer Science ", contact: "@brian.nyu" })

        expect(response.status).to.equal(200)
        expect(update.mock.calls[0].arguments[1]).to.deep.equal({ $set: { major: "Computer Science", contact: "@brian.nyu" } })
    })

    it("rejects a major that is too long", async () => {
        const response = await request.execute(app)
            .patch("/api/profile/me").set("Cookie", cookie)
            .send({ major: "x".repeat(101) })

        expect(response.status).to.equal(400)
    })

    it("rejects a blank name", async () => {
        const response = await request.execute(app)
            .patch("/api/profile/me").set("Cookie", cookie)
            .send({ full_name: "   " })

        expect(response.status).to.equal(400)
    })

    it("saves an uploaded photo", async () => {
        mock.method(Profile, "findOneAndUpdate", async (_filter, { $set }) => new Profile($set))
        const response = await request.execute(app)
            .patch("/api/profile/me").set("Cookie", cookie)
            .attach("photo", Buffer.from("test"), { filename: "me.png", contentType: "image/png" })

        expect(response.status).to.equal(200)
        expect(response.body.profile_picture).to.match(/^\/api\/uploads\/.+\.png$/)
        await unlink(response.body.profile_picture.replace("/api/", ""))
    })

    it("hides a provider's email and account id", async () => {
        mock.method(Profile, "findOne", async () =>
            new Profile({ id: 2, user: userId, full_name: "Gaston Tinham", email: "gaston.tinham@nyu.edu" }))
        const response = await request.execute(app).get("/api/profile/2").set("Cookie", cookie)

        expect(response.status).to.equal(200)
        expect(response.body.full_name).to.equal("Gaston Tinham")
        expect(response.body).to.not.have.any.keys("email", "user")
    })
})
