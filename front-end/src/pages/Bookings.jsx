import { useState } from 'react'
import { Link } from 'react-router'
import Header from './Header'
import './Booking.css'

export default function Bookings({ bookings, services = [] }) {
  const [period, setPeriod] = useState('upcoming')
  // read the clock once when the page opens, so re-renders don't move bookings between upcoming and past
  const [now] = useState(() => Date.now())
  const isUpcoming = b => ['requested', 'confirmed'].includes(b.status) && new Date(`${b.date}T${b.time}`).getTime() > now
  const displayStatus = b => ['requested', 'confirmed'].includes(b.status) && !isUpcoming(b) ? 'Past' : b.status.charAt(0).toUpperCase() + b.status.slice(1)
  const visible = bookings.filter(b => period === 'upcoming' ? isUpcoming(b) : !isUpcoming(b))
  return (
  <>
  <Header />
  <div className="booking-content">
    <h1>Manage bookings</h1>
    <div className="booking-switch"><button className="booking-button" onClick={() => setPeriod('upcoming')}>Upcoming</button><button className="booking-button" onClick={() => setPeriod('past')}>Past</button></div>
    <h2>{period === 'upcoming' ? 'Upcoming bookings' : 'Past bookings'}</h2>
    {visible.length === 0 && <p>No bookings yet.</p>}
    {visible.map(b => {
      const service = services.find(s => String(s.id) === b.serviceId)
      return <div className="booking-card" key={b.id}>
        <strong>{displayStatus(b)}</strong><p>{service?.title || 'Service'} · {service?.provider}</p>
        <p>{b.date} · {b.time}</p>
        <Link className="booking-button" to={`/bookings/${b.id}`}>View booking</Link>
      </div>
    })}
  </div>
  </>
  )
}
