import { expect } from "chai"
import { request } from "chai-http"
import { mockServices } from "./helpers/mockServices.mjs"
import app from "../app.js"

describe("GET /api/categories", () => {
    let restoreServices
    before(() => { restoreServices = mockServices() })
    after(() => restoreServices?.())

    it("returns a list of categories", async () => {
        const response = await request.execute(app).get("/api/categories")

        expect(response.status).to.equal(200)
        expect(response.body).to.be.an("array")
        expect(response.body).to.include("Tutoring")
    })
})