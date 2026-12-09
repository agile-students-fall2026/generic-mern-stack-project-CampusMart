import { expect } from "chai"
import { mock } from "node:test"
import mailer from "../mailer.js"

describe("sendPasswordResetEmail", () => {
    it("prints the link instead of sending when no SMTP server is set", async () => {
        const previousUrl = process.env.SMTP_URL
        delete process.env.SMTP_URL
        const log = mock.method(console, "log", () => {})

        try {
            await mailer.sendPasswordResetEmail("student@nyu.edu", "http://localhost:5173/reset-password?token=abc")
            expect(log.mock.calls.at(-1).arguments[0]).to.include("reset-password?token=abc")
        } finally {
            log.mock.restore()
            if (previousUrl !== undefined) process.env.SMTP_URL = previousUrl
        }
    })
})
