const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')

const bookingSchema = new mongoose.Schema({
  id: { type: String, default: randomUUID, required: true, unique: true },
  customerId: { type: Number, index: true },
  serviceId: { type: String, required: true },
  clientId: { type: Number, required: true, index: true},
  status: { type: String, enum: ['requested', 'confirmed', 'completed', 'cancelled', 'declined'], default: 'requested' },
  date: { type: String, required: true },
  time: { type: String, required: true },
  notes: { type: String, default: '', maxlength: 500 }
}, { versionKey: false, toJSON: { transform: (_, ret) => { delete ret._id; return ret } } })

// Only active bookings reserve a slot. MongoDB enforces this even for concurrent requests.
bookingSchema.index({ serviceId: 1, date: 1, time: 1 }, {
  unique: true,
  partialFilterExpression: { status: { $in: ['requested', 'confirmed'] } }
})

module.exports = mongoose.model('Booking', bookingSchema)
