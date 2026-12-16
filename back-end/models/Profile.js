const mongoose = require("mongoose")

const profileSchema = new mongoose.Schema({
    id: {type: Number, required: true, unique: true},

    user: {type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true, sparse: true},
    full_name: {type: String, required: true, trim: true},
    email: {type: String, required: true, trim: true, lowercase: true},
    university: { type: String, trim: true, default: ""},
    major: {type: String, trim: true, default: ""},
    contact: {type: String, trim: true, default: ""},
    bio: {type: String, trim: true, default: ""},
    profile_picture: {type: String, default: "https://picsum.photos/200/200"}
})

module.exports = mongoose.model("Profile", profileSchema)