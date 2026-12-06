require("dotenv").config()

const mongoose = require("mongoose")
const app = require("./app")
const Service = require("./Service")

const port = 3000

async function startServer(){
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        // console.log("Connected to MongoDB")
        await Service.init()
        // console.log("Service index ready")
        console.log("Connected to MongoDB")

    app.listen(port, ()=>{
        console.log(`Server Running on Port: ${port}`)
        })
    } catch {
        console.log("Could not connect to MongoDB")
    }
}

startServer()