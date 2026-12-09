import { expect } from "chai"
import { request } from "chai-http"
import { mockServices } from "./helpers/mockServices.mjs"
import app from "../app.js"
import { filterServices } from "../serviceFilter.js"

async function search(query) {
    const response = await request.execute(app).get("/api/services").query(query)
    expect(response.status).to.equal(200)
    return response.body
}

describe("GET /api/services?q", () => {
    let restoreServices

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    it("returns only listings that match the keyword", async () => {
        const results = await search({ q: "python" })

        expect(results.map(service => service.title)).to.include("Python programming tutoring")
        expect(results.every(service => `${service.title} ${service.provider} ${service.category}`.toLowerCase().includes("python"))).to.equal(true)
    })

    it("ignores case and extra spaces", async () => {
        expect(await search({ q: "  PYTHON  " })).to.deep.equal(await search({ q: "python" }))
    })

    it("matches on category", async () => {
        const results = await search({ q: "tailoring" })

        expect(results).to.not.be.empty
        expect(results.every(service => service.category === "Tailoring" || /tailoring/i.test(service.title))).to.equal(true)
    })

    it("returns every listing for an empty keyword", async () => {
        expect(await search({ q: "" })).to.have.lengthOf((await search({})).length)
    })

    it("returns an empty list when nothing matches", async () => {
        expect(await search({ q: "zzzz-no-such-listing" })).to.deep.equal([])
    })

    it("works together with sort", async () => {
        const prices = (await search({ q: "tutoring", sort: "price-low" })).map(service => service.price)

        expect(prices).to.not.be.empty
        expect(prices).to.deep.equal([...prices].sort((a, b) => a - b))
    })

    it("rejects a keyword that is too long or not text", async () => {
        const tooLong = await request.execute(app).get("/api/services").query({ q: "a".repeat(101) })
        const repeated = await request.execute(app).get("/api/services?q=a&q=b")

        expect(tooLong.status).to.equal(400)
        expect(repeated.status).to.equal(400)
    })
})

describe("GET /api/services filters", () => {
    let restoreServices

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    it("filters by category", async () => {
        const results = await search({ category: "Tutoring" })

        expect(results).to.not.be.empty
        expect(results.every(service => service.category === "Tutoring")).to.equal(true)
    })

    it("filters by price range, including the limits", async () => {
        const results = await search({ minPrice: "15", maxPrice: "30" })

        expect(results).to.not.be.empty
        expect(results.every(service => service.price >= 15 && service.price <= 30)).to.equal(true)
    })

    it("filters by minimum rating and leaves out unrated listings", async () => {
        const results = await search({ minRating: "4.5" })

        expect(results).to.not.be.empty
        expect(results.every(service => service.rating !== null && service.rating >= 4.5)).to.equal(true)
    })

    it("filters by day and time of day", async () => {
        const results = await search({ day: "Tuesday", time: "afternoon" })

        expect(results.map(service => service.title)).to.include("Python programming tutoring")
        expect(results.every(service => service.availability.days.includes("Tuesday"))).to.equal(true)
    })

    it("combines filters with keyword search and sort", async () => {
        const results = await search({ q: "tutoring", category: "Tutoring", maxPrice: "100", sort: "price-high" })
        const prices = results.map(service => service.price)

        expect(results.every(service => service.category === "Tutoring" && service.price <= 100)).to.equal(true)
        expect(prices).to.deep.equal([...prices].sort((a, b) => b - a))
    })

    it("treats empty filter values as no filter", async () => {
        const empty = { category: "", minPrice: "", maxPrice: "", minRating: "", day: "", time: "" }

        expect(await search(empty)).to.have.lengthOf((await search({})).length)
    })

    it("rejects invalid filter values", async () => {
        const invalidQueries = [
            { category: "Cooking" },
            { minPrice: "-5" },
            { maxPrice: "cheap" },
            { minPrice: "50", maxPrice: "10" },
            { minRating: "6" },
            { day: "Someday" },
            { time: "midnight" }
        ]

        for (const repeated of ["category=Tutoring&category=Repairs", "minPrice=1&minPrice=2", "day=Monday&day=Friday"]) {
            const response = await request.execute(app).get(`/api/services?${repeated}`)
            expect(response.status, repeated).to.equal(400)
        }

        for (const query of invalidQueries) {
            const response = await request.execute(app).get("/api/services").query(query)
            expect(response.status, JSON.stringify(query)).to.equal(400)
            expect(response.body.error).to.be.a("string")
        }
    })
})

describe("filterServices", () => {
    const listings = [
        { id: 1, title: "Dress alterations", provider: "Cody Aartsen", category: "Tailoring" },
        { id: 2, title: "Python programming tutoring", provider: "Gaston Tinham", category: "Tutoring" }
    ]

    it("needs every word to match, in any field", () => {
        expect(filterServices(listings, { q: "gaston tutoring" }).map(service => service.id)).to.deep.equal([2])
        expect(filterServices(listings, { q: "gaston dress" })).to.deep.equal([])
    })

    it("only keeps listings whose hours overlap the time of day", () => {
        const morning = { id: 3, title: "A", availability: { days: ["Monday"], startTime: "08:00", endTime: "11:00" } }
        const noHours = { id: 4, title: "B", availability: { days: ["Monday"], startTime: "", endTime: "" } }

        expect(filterServices([morning, noHours], { time: "morning" }).map(service => service.id)).to.deep.equal([3])
        expect(filterServices([morning, noHours], { time: "evening" })).to.deep.equal([])
    })

    it("does not change the list it was given", () => {
        const copy = structuredClone(listings)
        filterServices(listings, { q: "dress" })
        expect(listings).to.deep.equal(copy)
    })
})
