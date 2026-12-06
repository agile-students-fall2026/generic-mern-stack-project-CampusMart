const mongoose = require("mongoose")

const serviceSchema = new mongoose.Schema({
    title: String,
    description: String,
    userId: Number,
    category: String,
    price: Number,
    priceUnit: String,
    workSample: String,
    id: { type: Number, unique: true},
    status: String,
    featured: Boolean,
    recent: Boolean,
    numReviews: Number,
    rating: Number,
    createdAt: String,
    availability: {
        days: [String],
        startTime: String,
        endTime: String
}
})

const Service = mongoose.model("Service", serviceSchema)

module.exports = Service