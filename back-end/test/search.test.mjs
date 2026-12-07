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

describe("filterServices", () => {
    const listings = [
        { id: 1, title: "Dress alterations", provider: "Cody Aartsen", category: "Tailoring" },
        { id: 2, title: "Python programming tutoring", provider: "Gaston Tinham", category: "Tutoring" }
    ]

    it("needs every word to match, in any field", () => {
        expect(filterServices(listings, { q: "gaston tutoring" }).map(service => service.id)).to.deep.equal([2])
        expect(filterServices(listings, { q: "gaston dress" })).to.deep.equal([])
    })

    it("does not change the list it was given", () => {
        const copy = structuredClone(listings)
        filterServices(listings, { q: "dress" })
        expect(listings).to.deep.equal(copy)
    })
})
