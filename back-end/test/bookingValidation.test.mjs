import { expect } from 'chai'
import { request } from 'chai-http'
import app from '../app.js'
import jwt from 'jsonwebtoken'
import Profile from '../models/Profile.js'
import Booking from '../models/Booking.js'
import Service from '../Service.js'

const userId = '507f1f77bcf86cd799439011'
let cookie
const auth = () => request.execute(app)


const api = '/api/bookings'
const validBooking = {
  serviceId: '2',
  date: '2027-02-02',
  time: '16:00',
  notes: 'Test booking'
}

describe('Booking API validation', function () {
  let originalFindService, originalFindProfile, previousSecret
  before(() => {
    previousSecret = process.env.JWT_SECRET
    process.env.JWT_SECRET = 'booking-test-secret'
    cookie = `campusmart_session=${jwt.sign({ email: 'test@nyu.edu' }, process.env.JWT_SECRET, { subject: userId, expiresIn: 3600 })}`
  })
  after(() => { if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previousSecret })

  beforeEach(() => {
    originalFindProfile = Profile.findOne
    Profile.findOne = async () => ({ id: 1 })
    originalFindService = Service.findOne
    Service.findOne = async () => {
      throw new Error('Unexpected database access')
    }
  })

  afterEach(() => {
    Profile.findOne = originalFindProfile
    Service.findOne = originalFindService
  })

  it('rejects unauthenticated booking access', async () => {
    expect((await request.execute(app).get(api)).status).to.equal(401)
  })

  it('rejects a missing service ID', async () => {
    const response = await auth().post(api).set('Cookie', cookie).send({
      date: validBooking.date,
      time: validBooking.time
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid service ID', async () => {
    const response = await auth().post(api).set('Cookie', cookie).send({
      ...validBooking,
      serviceId: '-1'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid calendar date', async () => {
    const response = await auth().post(api).set('Cookie', cookie).send({
      ...validBooking,
      date: '2027-02-30'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid time', async () => {
    const response = await auth().post(api).set('Cookie', cookie).send({
      ...validBooking,
      time: '25:00'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects non-string booking notes', async () => {
    const response = await auth().post(api).set('Cookie', cookie).send({
      ...validBooking,
      notes: 123
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an availability request without a date', async () => {
    const response = await auth().get(`${api}/availability`).set('Cookie', cookie).query({
      serviceId: validBooking.serviceId
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an availability request with an invalid date', async () => {
    const response = await auth().get(`${api}/availability`).set('Cookie', cookie).query({
      serviceId: validBooking.serviceId,
      date: '2027-13-01'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid provider weekday', async () => {
    Service.findOne = async () => ({ id: 2, userId: 1, status: 'Active' })
    const response = await auth().patch(`${api}/services/2/availability`).set('Cookie', cookie).send({
      days: ['InvalidDay'],
      startTime: '16:00',
      endTime: '19:00'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an availability end time before the start time', async () => {
    Service.findOne = async () => ({ id: 2, userId: 1, status: 'Active' })
    const response = await auth().patch(`${api}/services/2/availability`).set('Cookie', cookie).send({
      days: ['Tuesday'],
      startTime: '19:00',
      endTime: '16:00'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid booking status in the model', () => {
    const booking = new Booking({
      ...validBooking,
      status: 'invalid'
    })
    const error = booking.validateSync()
    expect(error.errors.status).to.exist
  })

  it('accepts valid booking data in the model', () => {
    const booking = new Booking(validBooking)
    expect(booking.validateSync()).to.equal(undefined)
  })
})
