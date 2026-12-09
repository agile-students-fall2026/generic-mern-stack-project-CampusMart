const nodemailer = require("nodemailer")

// sends through the SMTP server in SMTP_URL; without one (e.g. local development) the email is printed to the server console
function createTransport() {
    if (process.env.SMTP_URL) {
        return nodemailer.createTransport(process.env.SMTP_URL)
    }
    return nodemailer.createTransport({ jsonTransport: true })
}

async function sendPasswordResetEmail(to, resetLink) {
    const message = {
        from: process.env.MAIL_FROM ?? "CampusMart <no-reply@campusmart.local>",
        to,
        subject: "Reset your CampusMart password",
        text: `Someone asked to reset the password for your CampusMart account.\n\n` +
            `To choose a new password, open this link within 1 hour:\n${resetLink}\n\n` +
            `If you didn't ask for this, you can ignore this email; your password won't change.`
    }

    await createTransport().sendMail(message)

    if (!process.env.SMTP_URL) {
        console.log(`Password reset link for ${to} (no SMTP_URL set, so no email was sent): ${resetLink}`)
    }
}

module.exports = { sendPasswordResetEmail }
