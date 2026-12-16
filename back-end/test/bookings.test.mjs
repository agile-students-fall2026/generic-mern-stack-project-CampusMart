import { expect } from 'chai'
import { request } from 'chai-http'
import app from '../app.js'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import Profile from '../models/Profile.js'
import Booking from '../models/Booking.js'
import Service from '../Service.js'
import { randomUUID } from 'node:crypto'
import dotenv from 'dotenv'
dotenv.config() 

// Use a unique Atlas test database, never the shared application database.
const api = '/api/bookings'
const serviceId = '2' // Python tutoring: Tuesday/Thursday, 16:00–19:00
const tuesday = '2027-02-02'
const thursday = '2027-02-04'
let customerCookie, providerCookie, strangerCookie, previousSecret
const createBooking = (date, time) => request.execute(app).post(api).set('Cookie', customerCookie).send({ serviceId, date, time, notes: 'Test booking' })

describe('MongoDB booking API', function () {
  this.timeout(30000)
  const dbName = `campusmart_booking_test_${randomUUID().replaceAll('-', '')}`
  before(async function () {
    if (!process.env.MONGODB_TEST_URI) this.skip()
    await mongoose.connect(process.env.MONGODB_TEST_URI, { dbName, serverSelectionTimeoutMS: 10000 })
    previousSecret = process.env.JWT_SECRET
    process.env.JWT_SECRET = 'booking-integration-secret'
    const accounts = [1, 2, 3].map(id => ({ id, user: new mongoose.Types.ObjectId(), full_name: `Test user ${id}`, email: `test${id}@nyu.edu` }))
    await Profile.create(accounts)
    ;[customerCookie, providerCookie, strangerCookie] = accounts.map(account => `campusmart_session=${jwt.sign({ email: account.email }, process.env.JWT_SECRET, { subject: String(account.user), expiresIn: 3600 })}`)
    await Promise.all([Booking.init(), Service.init()])
    await Service.create({ id: 2, userId: 2, status: 'Active', availability: { days: ['Tuesday', 'Thursday'], startTime: '16:00', endTime: '19:00' } })
  })
  after(async () => {
    if (mongoose.connection.name === dbName) {
      try { await mongoose.connection.dropDatabase() } finally { await mongoose.disconnect(); if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret }
    }
  })
  beforeEach(async () => { await Booking.deleteMany({}) })

  it('retrieves the booking list', async () => {
    const response = await request.execute(app).get(api).set('Cookie', customerCookie)
    expect(response.status).to.equal(200)
    expect(response.body).to.be.an('array')
  })

  it('uses the provider schedule for available slots', async () => {
    const available = await request.execute(app).get(`${api}/availability`).set('Cookie', customerCookie).query({ serviceId, date: tuesday })
    expect(available.status).to.equal(200)
    expect(available.body.slots).to.deep.equal(['16:00', '16:30', '17:00', '17:30', '18:00', '18:30'])
    const unavailable = await request.execute(app).get(`${api}/availability`).set('Cookie', customerCookie).query({ serviceId, date: '2027-02-01' })
    expect(unavailable.status).to.equal(200)
    expect(unavailable.body.slots).to.deep.equal([])
  })

  it('creates and retrieves a booking', async () => {
    const created = await createBooking(tuesday, '16:00')
    expect(created.status).to.equal(201)
    expect(created.body).to.include({ serviceId, date: tuesday, time: '16:00' })
    const fetched = await request.execute(app).get(`${api}/${created.body.id}`).set('Cookie', customerCookie)
    expect(fetched.status).to.equal(200)
    expect(fetched.body.id).to.equal(created.body.id)
    expect(await Booking.exists({ id: created.body.id })).to.not.equal(null)
  })

  it('prevents double-booking the same slot', async () => {
    const first = await createBooking(tuesday, '16:30')
    expect(first.status).to.equal(201)
    const duplicate = await createBooking(tuesday, '16:30')
    expect(duplicate.status).to.equal(409)
  })

  it('rejects concurrent requests for the same slot', async () => {
    const results = await Promise.all([createBooking(tuesday, '16:30'), createBooking(tuesday, '16:30')])
    expect(results.map(result => result.status).sort()).to.deep.equal([201, 409])
  })

  it('rejects invalid dates and unavailable slots', async () => {
    expect((await createBooking('2027-02-30', '16:00')).status).to.equal(400)
    expect((await createBooking('2027-02-01', '16:00')).status).to.equal(400)
    expect(await Booking.countDocuments()).to.equal(0)
  })

  it('reads updated service availability from MongoDB', async () => {
    const response = await request.execute(app).patch(`${api}/services/2/availability`).set('Cookie', providerCookie).send({ days: ['Tuesday'], startTime: '10:00', endTime: '11:00' })
    expect(response.status).to.equal(200)
    try {
      const service = await Service.findOne({ id: 2 })
      expect(service.availability.startTime).to.equal('10:00')
      const available = await request.execute(app).get(`${api}/availability`).set('Cookie', customerCookie).query({ serviceId, date: tuesday })
      expect(available.body.slots).to.deep.equal(['10:00', '10:30'])
    } finally {
      await Service.updateOne({ id: 2 }, { availability: { days: ['Tuesday', 'Thursday'], startTime: '16:00', endTime: '19:00' } })
    }
  })

  it('restricts access and lets the provider accept a request', async () => {
    const created = await createBooking(tuesday, '17:00')
    expect(created.status).to.equal(201)
    const path = `${api}/${created.body.id}`
    expect((await request.execute(app).get(path).set('Cookie', strangerCookie)).status).to.equal(404)
    expect((await request.execute(app).patch(path).set('Cookie', customerCookie).send({ status: 'confirmed' })).status).to.equal(403)
    const received = await request.execute(app).get(api).set('Cookie', providerCookie)
    expect(received.body[0]).to.include({ role: 'provider', customerName: 'Test user 1' })
    expect((await request.execute(app).patch(path).set('Cookie', providerCookie).send({ status: 'confirmed' })).status).to.equal(200)
    expect((await request.execute(app).get(path).set('Cookie', customerCookie)).body.status).to.equal('confirmed')
  })

  it('reschedules a booking', async () => {
    const created = await createBooking(tuesday, '17:00')
    expect(created.status).to.equal(201)
    const updated = await request.execute(app).patch(`${api}/${created.body.id}`).set('Cookie', customerCookie).send({ date: thursday, time: '17:00', status: 'requested' })
    expect(updated.status).to.equal(200)
    expect(updated.body).to.include({ date: thursday, time: '17:00' })
  })

  it('cancels a booking and frees its slot', async () => {
    const created = await createBooking(thursday, '18:00')
    expect(created.status).to.equal(201)
    const cancelled = await request.execute(app).patch(`${api}/${created.body.id}`).set('Cookie', customerCookie).send({ status: 'cancelled' })
    expect(cancelled.status).to.equal(200)
    const available = await request.execute(app).get(`${api}/availability`).set('Cookie', customerCookie).query({ serviceId, date: thursday })
    expect(available.body.slots).to.include('18:00')
  })
})
