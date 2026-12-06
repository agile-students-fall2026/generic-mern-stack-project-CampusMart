require("dotenv").config()

const mongoose = require("mongoose")
const Service = require("/Service.js")
const services = require("./services.json")

async function seedServices() {
    try {
        await mongoose.connect(process.env.MONGODB_URI)

        const count = await Service.countDocuments()

        if (count === 0) {
            await Service.insertMany(services)
            console.log("Services added to MongoDB")
        } else {
            console.log("Services already exist")
        }
    } catch {
        console.log("Could not add services")
    } finally {
        await mongoose.disconnect()
    }
}

seedServices()