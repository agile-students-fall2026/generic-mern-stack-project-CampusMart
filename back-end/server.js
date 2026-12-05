require("dotenv").config()

const mongoose = require("mongoose")
const app = require("./app")

const port = 3000

async function startServer(){
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        console.log("Connected to MongoDB")

    app.listen(port, ()=>{
        console.log(`Server Running on Port: ${port}`)
        })
    } catch {
        console.log("Could not connect to MongoDB")
    }
}

startServer()