const express = require("express")
const crypto = require("crypto")
const bcrypt = require("bcryptjs")
const { body, validationResult } = require("express-validator")
const User = require("./models/User")
const mailer = require("./mailer")

const router = express.Router()

const resetLinkMinutes = 60
const sentMessage = "If an account exists for that email, we sent a link to reset your password."
const invalidLinkMessage = "This reset link is invalid or has expired. Please ask for a new one."

// only a hash of the token is stored, so a leaked database can't be used to reset passwords
const hashToken = token => crypto.createHash("sha256").update(token).digest("hex")

function firstError(req, res) {
    const errors = validationResult(req)
    if (errors.isEmpty()) return false
    res.status(400).json({ error: errors.array()[0].msg })
    return true
}

const forgotPasswordRules = [
    body("email")
        .isString().withMessage("Enter an email address.").bail()
        .trim()
        .isEmail().withMessage("Enter a valid email address.")
        .toLowerCase()
]

// always gives the same answer, so nobody can use this form to find out who has an account
router.post("/forgot-password", forgotPasswordRules, async (req, res) => {
    if (firstError(req, res)) return

    const user = await User.findOne({ email: req.body.email })

    if (user) {
        const token = crypto.randomBytes(32).toString("hex")
        user.resetTokenHash = hashToken(token)
        user.resetTokenExpires = new Date(Date.now() + resetLinkMinutes * 60 * 1000)
        await user.save()

        const appUrl = process.env.APP_URL ?? "http://localhost:5173"
        await mailer.sendPasswordResetEmail(user.email, `${appUrl}/reset-password?token=${token}`)
    }

    res.json({ message: sentMessage })
})

const resetPasswordRules = [
    body("token")
        .isString().bail()
        .isHexadecimal().bail()
        .isLength({ min: 64, max: 64 })
        .withMessage(invalidLinkMessage),
    body("password")
        .isString().withMessage("Enter a password.").bail()
        .custom(password => password.length >= 8 && !bcrypt.truncates(password))
        .withMessage("Use at least 8 characters and at most 72 bytes for your password.")
]

router.post("/reset-password", resetPasswordRules, async (req, res) => {
    if (firstError(req, res)) return

    const user = await User.findOne({
        resetTokenHash: hashToken(req.body.token),
        resetTokenExpires: { $gt: new Date() }
    })

    if (!user) {
        return res.status(400).json({ error: invalidLinkMessage })
    }

    user.passwordHash = await bcrypt.hash(req.body.password, 10)
    // each link works only once
    user.resetTokenHash = undefined
    user.resetTokenExpires = undefined
    await user.save()

    res.json({ message: "Your password has been reset. You can log in with your new password." })
})

module.exports = router
