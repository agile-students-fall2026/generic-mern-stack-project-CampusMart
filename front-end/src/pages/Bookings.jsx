import { useState } from 'react'
import { Link } from 'react-router'
import Header from './Header'
import './Booking.css'

export default function Bookings({ bookings, services = [] }) {
  const [period, setPeriod] = useState('upcoming')
  // read the clock once when the page opens, so re-renders don't move bookings between upcoming and past
  const [now] = useState(() => Date.now())
  const isUpcoming = b => ['requested', 'confirmed'].includes(b.status) && new Date(`${b.date}T${b.time}`).getTime() > now
  const visible = bookings.filter(b => period === 'upcoming' ? isUpcoming(b) : !isUpcoming(b)).sort((a, b) => {
    const first = `${a.date}T${a.time}`
    const second = `${b.date}T${b.time}`
    return period === 'upcoming' ? first.localeCompare(second) : second.localeCompare(first)
  })
  return (
  <>
  <Header />
  <div className="booking-content">
    <h1>Manage bookings</h1>
    <div className="booking-switch"><button className={`booking-button ${period === 'upcoming' ? 'selected' : ''}`} aria-pressed={period === 'upcoming'} onClick={() => setPeriod('upcoming')}>Upcoming</button><button className={`booking-button ${period === 'past' ? 'selected' : ''}`} aria-pressed={period === 'past'} onClick={() => setPeriod('past')}>Past</button></div>
    <h2>{period === 'upcoming' ? 'Upcoming bookings' : 'Past bookings'}</h2>
    {visible.length === 0 && <p>No bookings yet.</p>}
    {visible.map(b => {
      const service = services.find(s => String(s.id) === b.serviceId)
      return <div className="booking-card" key={b.id}>
        <strong>{b.status}</strong><p>{service?.title || 'Service'} · {service?.provider}</p>
        <p>{b.date} · {b.time}</p>
        <Link className="booking-button" to={`/bookings/${b.id}`}>View booking</Link>
      </div>
    })}
  </div>
  </>
  )
}
