const mongoose = require("mongoose")

const userSchema = new mongoose.Schema({
    email: { type: String, required: true, lowercase: true, unique: true },
    passwordHash: { type: String, required: true },
    // set while a password reset link is waiting to be used
    resetTokenHash: { type: String, index: true },
    resetTokenExpires: Date
})

module.exports = mongoose.model("User", userSchema)