import { mock } from "node:test"
import { expect } from "chai"
import { request } from "chai-http"
import jwt from "jsonwebtoken"
import app from "../app.js"
import Profile from "../models/Profile.js"

const userId = "507f1f77bcf86cd799439011"

describe("GET /api/profile/:id", () => {
    let previousSecret
    let cookie

    before(() => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-test-secret"
        const token = jwt.sign({ email: "brian@nyu.edu" }, process.env.JWT_SECRET, { subject: userId, expiresIn: 60 })
        cookie = `campusmart_session=${token}`
    })

    afterEach(() => mock.restoreAll())

    after(() => {
        if (previousSecret === undefined) delete process.env.JWT_SECRET
        else process.env.JWT_SECRET = previousSecret
    })

    const getProfile = id => request.execute(app).get(`/api/profile/${id}`).set("Cookie", cookie)

    it("rejects requests that aren't logged in", async () => {
        const response = await request.execute(app).get("/api/profile/2")

        expect(response.status).to.equal(401)
    })

    it("returns only the public fields", async () => {
        const publicFields = {
            id: 2,
            full_name: "Gaston Tinham",
            university: "NYU",
            bio: "Student tutor.",
            profile_picture: "https://picsum.photos/200/200"
        }
        const findOne = mock.method(Profile, "findOne", async () =>
            new Profile({ ...publicFields, user: userId, email: "gaston.tinham@nyu.edu" }))
        const response = await getProfile(2)

        expect(response.status).to.equal(200)
        expect(response.body).to.deep.equal(publicFields)
        expect(findOne.mock.calls[0].arguments[0]).to.deep.equal({ id: 2 })
    })

    it("returns 404 for a profile that doesn't exist", async () => {
        mock.method(Profile, "findOne", async () => null)
        const response = await getProfile(999)

        expect(response.status).to.equal(404)
        expect(response.body).to.have.property("error")
    })

    it("returns 404 for a non-numeric id", async () => {
        const response = await getProfile("abc")

        expect(response.status).to.equal(404)
        expect(response.body).to.have.property("error")
    })
})
