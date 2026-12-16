import { mock } from "node:test"
import { expect } from "chai"
import jwt from "jsonwebtoken"
import {request} from "chai-http"
import { mockServices } from "./helpers/mockServices.mjs"
import app from "../app.js"
import Profile from "../models/Profile.js"

const availability = { days: ["Tuesday", "Thursday"], startTime: "16:00", endTime: "19:00" }

describe("GET /api/services", () => {
    let restoreServices

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    it("returns a list of services", async () => {
    const response = await request.execute(app).get("/api/services")

    expect(response.status).to.equal(200)
    expect(response.body).to.be.an("array")
    expect(response.body.length).to.be.greaterThan(0)
    })
})

describe("POST /api/services", () => {
    let restoreServices

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    it("receives service data", async () => {
        const newService = {
            title: "Calculus tutoring",
            availability,
            userId: 1,
            category: "Tutoring",
            price: 25
        }
        const response = await request.execute(app).post("/api/services").send(newService)

        expect(response.status).to.equal(200)
        expect(response.body.title).to.equal("Calculus tutoring")

        expect(response.body.id).to.be.a("number")

        const list = await request.execute(app).get("/api/services")
        expect(list.status).to.equal(200)

        const savedService = list.body.find(service => service.id === response.body.id)
        expect(savedService).to.exist
    })

    it("rejects a service without a title", async () => {
        const newService = {
            userId: 1,
            category: "Tutoring",
            price: 25
        }
        const response = await request.execute(app).post("/api/services").send(newService)

        expect(response.status).to.equal(400)
    })

    it("rejects a service with an invalid category", async () => {
        for (const category of ["", "x".repeat(31), "<script>"]) {
            const response = await request.execute(app).post("/api/services")
                .send({ title: "Baking Cookies", userId: 1, category, price: 25 })

            expect(response.status, JSON.stringify(category)).to.equal(400)
        }
    })

    it("rejects a service with an invalid userId", async () => {
        const newService = {
            title: "Python tutoring",
            userId: 10,
            category: "Tutoring",
            price:25
        }

        const response = await request.execute(app).post("/api/services").send(newService)
        expect(response.status).to.equal(400)
    })

    it("rejects a service with an invalid price", async () => {
        const newService = {
            title: "Python tutoring",
            userId: 1,
            category: "Tutoring",
            price:-1
        }

        const response = await request.execute(app).post("/api/services").send(newService)
        expect(response.status).to.equal(400)
    })

    it("creates a service from form data without a photo", async () => {
        const response = await request.execute(app).post("/api/services").field("title", "Calculus Tutoring").field("userId", "1").field("category", "Tutoring").field("price","25").field("priceUnit", "hour").field("availability", JSON.stringify(availability))

        expect(response.status).to.equal(200)
        expect(response.body.price).to.equal(25)
        expect(response.body.userId).to.equal(1)
    })
})
describe("POST /api/services validation", () => {
    let restoreServices
    const validService = { availability, title: "Guitar lessons", userId: 1, category: "Tutoring", price: 20, priceUnit: "hour" }
    const post = service => request.execute(app).post("/api/services").send(service)

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    it("trims the title and description before saving", async () => {
        const response = await post({ ...validService, title: "  Guitar lessons  ", description: "  Beginners welcome " })

        expect(response.status).to.equal(200)
        expect(response.body.title).to.equal("Guitar lessons")
        expect(response.body.description).to.equal("Beginners welcome")
    })

    it("ignores fields a seller is not allowed to set", async () => {
        const response = await post({ ...validService, rating: 5, numReviews: 100, featured: true, status: "Paused", id: 1 })

        expect(response.status).to.equal(200)
        expect(response.body.rating).to.equal(null)
        expect(response.body.numReviews).to.equal(0)
        expect(response.body.featured).to.equal(false)
        expect(response.body.status).to.equal("Active")
        expect(response.body.id).to.not.equal(1)
    })

    it("rejects invalid listings with a readable error", async () => {
        const invalidServices = [
            { ...validService, title: "   " },
            { ...validService, title: "a".repeat(101) },
            { ...validService, title: ["Guitar", "lessons"] },
            { ...validService, description: "a".repeat(1001) },
            { ...validService, userId: "abc" },
            { ...validService, userId: 1.5 },
            { ...validService, price: "free" },
            { ...validService, price: [10, 20] },
            { ...validService, priceUnit: "month" }
        ]

        for (const service of invalidServices) {
            const response = await post(service)
            expect(response.status, JSON.stringify(service)).to.equal(400)
            expect(response.body.error).to.be.a("string")
        }
    })

    it("accepts each time-based price unit", async () => {
        for (const priceUnit of ["30 minutes", "hour", "day", "week"]) {
            const response = await post({ ...validService, priceUnit })

            expect(response.status, priceUnit).to.equal(200)
            expect(response.body.priceUnit).to.equal(priceUnit)
        }
    })

    it("requires valid availability", async () => {
        for (const value of [undefined, { ...availability, days: [] }, { ...availability, endTime: "16:15" }]) {
            const response = await post({ ...validService, availability: value })
            expect(response.status).to.equal(400)
        }
    })

    it("accepts a price of zero", async () => {
        const response = await post({ ...validService, price: 0 })

        expect(response.status).to.equal(200)
        expect(response.body.price).to.equal(0)
    })
})

describe("GET /api/services/:id", () => {
    let restoreServices

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    it("returns one service with its provider name", async () => {
        const response = await request.execute(app).get("/api/services/2")

        expect(response.status).to.equal(200)
        expect(response.body.id).to.equal(2)
        expect(response.body.title).to.equal("Python programming tutoring")
        expect(response.body.provider).to.be.a("string").and.not.equal("")
    })

    it("returns 404 for a service that does not exist", async () => {
        const response = await request.execute(app).get("/api/services/9999")

        expect(response.status).to.equal(404)
    })

    it("rejects an id that is not a positive whole number", async () => {
        for (const id of ["abc", "0", "1.5"]) {
            const response = await request.execute(app).get(`/api/services/${id}`)
            expect(response.status).to.equal(400)
        }
    })
})

describe("PATCH /api/services/:id", () => {
    const userId = "507f1f77bcf86cd799439011"
    let restoreServices
    let profileMock
    let previousSecret
    let cookie
    const patch = (id, changes) => request.execute(app)
        .patch(`/api/services/${id}`).set("Cookie", cookie).send(changes)

    before(() => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-test-secret"
        const token = jwt.sign({ email: "cody@nyu.edu" }, process.env.JWT_SECRET, { subject: userId, expiresIn: 60 })
        cookie = `campusmart_session=${token}`
    })

    beforeEach(() => {
        restoreServices = mockServices()
        profileMock = mock.method(Profile, "findOne", async filter =>
            filter.user === userId || filter.id === 1 ? { id: 1, full_name: "Cody Aartsen" } : null)
    })

    afterEach(() => {
        profileMock.mock.restore()
        restoreServices()
    })

    after(() => {
        if (previousSecret === undefined) delete process.env.JWT_SECRET
        else process.env.JWT_SECRET = previousSecret
    })

    it("saves a new price unit and keeps the other fields", async () => {
        const before = await request.execute(app).get("/api/services/1")
        const response = await patch(1, { priceUnit: "week" })
        const after = await request.execute(app).get("/api/services/1")

        expect(response.status).to.equal(200)
        expect(after.body).to.deep.equal({ ...before.body, priceUnit: "week" })
    })

    it("rejects invalid changes", async () => {
        for (const changes of [{}, { priceUnit: "month" }, { priceUnit: "" }, { title: " " }, { status: "Deleted" }, { rating: 5 }]) {
            const response = await patch(1, changes)
            expect(response.status, JSON.stringify(changes)).to.equal(400)
        }
    })

    it("rejects changes to another user's listing", async () => {
        const response = await patch(2, { price: 1 })

        expect(response.status).to.equal(403)
    })

    it("returns 404 for a service that does not exist", async () => {
        const response = await patch(9999, { price: 1 })

        expect(response.status).to.equal(404)
    })

    it("rejects requests that aren't logged in", async () => {
        const response = await request.execute(app).patch("/api/services/1").send({ price: 1 })

        expect(response.status).to.equal(401)
    })
})
