require("dotenv").config()

const mongoose = require("mongoose")
const Profile = require("./models/Profile")
const users = require("./users.json")

async function seedProfiles() {
    try {
        await mongoose.connect(process.env.MONGODB_URI)

        if (await Profile.countDocuments() === 0) {
            await Profile.insertMany(users)
            console.log("Profiles added to MongoDB")
        } else {
            console.log("Profiles already exist")
        }
    } catch (error) {
        console.error("Could not add profiles:", error.message)
    } finally {
        await mongoose.disconnect()
    }
}

seedProfiles()