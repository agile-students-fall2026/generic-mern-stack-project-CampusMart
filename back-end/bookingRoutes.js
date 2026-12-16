const express = require('express')
const Booking = require('./models/Booking')
const Service = require('./Service')
const Profile = require('./models/Profile')
const passport = require('passport')

const router = express.Router()
const { findOrCreateProfile } = require('./profileStore')
const requireAuth = passport.authenticate('jwt', { session: false })

const editable = ['requested', 'confirmed']
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

router.use(passport.authenticate('jwt', { session: false }))

router.use(requireAuth, async (req, res, next) => {
  req.profile = await findOrCreateProfile(req.user)
  next()
})

const withRole = (booking, role) => ({...booking.toJSON(), role})
const roleOf = async (booking, profile) => {
  if (booking.clientId === profile.id) return 'client'
  const service = await getService(booking.serviceId)
  return service?.userId === profile.id ? 'provider' : null
}

router.use(async (req, res, next) => {
  const profile = await Profile.findOne({ user: req.user.id })
  if (!profile) return res.status(403).json({ error: 'Profile required.' })
  req.bookingProfile = profile
  next()
})

const validId = id => /^\d+$/.test(String(id)) && Number.isSafeInteger(Number(id)) && Number(id) > 0
const validTime = t => typeof t === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) &&
  new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d

const minutes = t => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

const timeLabel = t =>
  `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`

const getService = id => validId(id) ? Service.findOne({ id: Number(id) }) : null

const isFuture = (date, time) => {
  const now = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(new Date()).replace(' ', 'T')
  return `${date}T${time}` > now
}

const offeredSlots = (service, date) => {
  if (!service?.availability) return []
  const { days, startTime, endTime } = service.availability
  const day = weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()]
  if (!Array.isArray(days) || !days.includes(day)) return []
  if (!validTime(startTime) || !validTime(endTime)) return []
  const slots = []
  for (let t = minutes(startTime); t + 30 <= minutes(endTime); t += 30) {
    slots.push(timeLabel(t))
  }
  return slots
}

const roleFor = (booking, service, profile) =>
  booking.customerId === profile.id ? 'customer' :
    service?.userId === profile.id && booking.customerId != null ? 'provider' : null

const present = async (booking, service, profile) => {
  const role = roleFor(booking, service, profile)
  const customer = role === 'provider' ? await Profile.findOne({ id: booking.customerId }) : null
  return { ...booking.toJSON(), role, customerName: customer?.full_name || null }
}

const activeFilter = (serviceId, date, excludeId) => ({
  serviceId: String(Number(serviceId)), date,
  status: { $in: editable },
  ...(excludeId ? { id: { $ne: excludeId } } : {})
})

const isTaken = (serviceId, date, time, excludeId) =>
  Booking.exists({ ...activeFilter(serviceId, date, excludeId), time })

router.patch('/services/:serviceId/availability', async (req, res) => {
  const service = await getService(req.params.serviceId)
  if (!service) return res.status(404).json({ error: 'Service not found.' })
  if (service.userId !== req.bookingProfile.id) return res.status(403).json({ error: 'Only the provider can change availability.' })

  const { days, startTime, endTime } = req.body || {}
  if (!Array.isArray(days) || !days.length || days.some(d => !weekdays.includes(d)) ||
      !validTime(startTime) || !validTime(endTime) || minutes(endTime) - minutes(startTime) < 30) {
    return res.status(400).json({ error: 'Invalid service availability.' })
  }

  const availability = { days, startTime, endTime }
  await Service.updateOne({ id: service.id, userId: req.bookingProfile.id },
    { $set: { availability } }, { runValidators: true })
  res.json(availability)
})

router.get('/availability', async (req, res) => {
  const { serviceId, date, excludeBookingId } = req.query
  if (!validId(serviceId) || !validDate(date) ||
      (excludeBookingId !== undefined && typeof excludeBookingId !== 'string')) {
    return res.status(400).json({ error: 'Valid serviceId and date are required.' })
  }

  const service = await getService(serviceId)
  if (!service) return res.status(404).json({ error: 'Service not found.' })

  const excluded = excludeBookingId && await Booking.findOne({
    id: excludeBookingId, customerId: req.bookingProfile.id,
    serviceId: String(Number(serviceId))
  })

  const taken = await Booking.find(activeFilter(serviceId, date,
    excluded ? excludeBookingId : undefined)).distinct('time')

  const slots = offeredSlots(service, date).filter(t => isFuture(date, t) && !taken.includes(t))
  res.json({ serviceId: String(service.id), date, slots })
})

router.get('/', async (req, res) => {
  const myServiceIds = (await Service.find({ 
    userId: req.profile.id 
  }).distinct('id')).map()
  const bookings = await Booking.find({ $or: [{ clientId: req.profile.id }, { serviceId: { $in: myServiceIds } }] })
  res.json(bookings.map(b => withRole(b, b.clientId === req.profile.id ? 'client' : 'provider')))
})

router.get('/:id', async (req, res) => {
  const booking = await Booking.findOne({ id: req.params.id })
  const role = booking && await roleOf(booking, req.profile)
  if (!role) return res.status(404).json({ error: 'Booking not found.' })
  res.json(withRole(booking, role))
})

router.post('/', async (req, res) => {
  const { serviceId, date, time, notes = '' } = req.body || {}
  if (!validId(serviceId) || !validDate(date) || !validTime(time) || typeof notes !== 'string') {
    return res.status(400).json({ error: 'Invalid booking data.' })
  }
  if (notes.length > 500) return res.status(400).json({ error: 'Notes cannot exceed 500 characters.' })
  if (!isFuture(date, time)) return res.status(400).json({ error: 'Booking time must be in the future.' })

  const service = await getService(serviceId)
  if (!service) return res.status(404).json({ error: 'Service not found.' })
  if (service.userId === req.bookingProfile.id) return res.status(403).json({ error: 'You cannot book your own service.' })
  if (!offeredSlots(service, date).includes(time)) return res.status(400).json({ error: 'Time is not an offered slot.' })
  if (await isTaken(serviceId, date, time)) return res.status(409).json({ error: 'This time slot is already booked.' })

  const booking = await Booking.create({
    customerId: req.bookingProfile.id, serviceId: String(Number(serviceId)),
    status: 'requested', date, time, notes
  })
  res.status(201).json(await present(booking, service, req.bookingProfile))
})

router.patch('/:id', async (req, res) => {
  const booking = await Booking.findOne({ id: req.params.id })
  if (!booking) return res.status(404).json({ error: 'Booking not found.' })

  const service = await getService(booking.serviceId)
  const role = roleFor(booking, service, req.bookingProfile)
  if (!role) return res.status(404).json({ error: 'Booking not found.' })

  const changes = req.body || {}
  const keys = Object.keys(changes)
  const changingTime = changes.date !== undefined || changes.time !== undefined

  if (!keys.length || keys.some(k => !['date', 'time', 'notes', 'status'].includes(k))) {
    return res.status(400).json({ error: 'Unsupported booking update.' })
  }
  if (!editable.includes(booking.status) || !isFuture(booking.date, booking.time)) {
    return res.status(409).json({ error: 'This booking cannot be changed.' })
  }
  if (role === 'provider' && (keys.length !== 1 || changes.status !== 'confirmed' || booking.status !== 'requested')) {
    return res.status(403).json({ error: 'Providers may only accept pending requests.' })
  }
  if (role === 'customer') {
    if (changes.status !== undefined && !['requested', 'cancelled'].includes(changes.status)) {
      return res.status(403).json({ error: 'Invalid customer status update.' })
    }
    if (changes.status === 'requested' && !changingTime) return res.status(400).json({ error: 'Select a new booking time.' })
    if (changingTime) changes.status = 'requested'
    if (changes.notes !== undefined && changes.status === 'cancelled') return res.status(400).json({ error: 'Invalid cancellation update.' })
  }

  if (changes.notes !== undefined && (typeof changes.notes !== 'string' || changes.notes.length > 500)) {
    return res.status(400).json({ error: 'Invalid notes.' })
  }
  if (changes.date !== undefined && !validDate(changes.date)) return res.status(400).json({ error: 'Invalid date.' })
  if (changes.time !== undefined && !validTime(changes.time)) return res.status(400).json({ error: 'Invalid time.' })

  if (changingTime) {
    const date = changes.date ?? booking.date
    const time = changes.time ?? booking.time
    if (!isFuture(date, time) || !offeredSlots(service, date).includes(time)) {
      return res.status(400).json({ error: 'Time is not an offered future slot.' })
    }
    if (await isTaken(booking.serviceId, date, time, booking.id)) {
      return res.status(409).json({ error: 'This time slot is already booked.' })
    }
  }

  const updated = await Booking.findOneAndUpdate(
    { id: booking.id, status: booking.status, date: booking.date, time: booking.time },
    { $set: changes }, { new: true, runValidators: true }
  )
  if (!updated) return res.status(409).json({ error: 'Booking changed. Please try again.' })
  res.json(await present(updated, service, req.bookingProfile))
})

router.use((error, req, res, next) => {
  console.error('Booking API error:', error)
  if (error.code === 11000) return res.status(409).json({ error: 'This time slot is already booked.' })
  if (error.name === 'ValidationError') return res.status(400).json({ error: 'Invalid booking data.' })
  res.status(500).json({ error: 'Unable to access booking data.' })
})

module.exports = router