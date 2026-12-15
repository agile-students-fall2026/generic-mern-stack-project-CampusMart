import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import './Booking.css'

export default function BookingDetails({ bookings, updateBooking, services = [] }) {
  const { bookingId } = useParams()
  const booking = bookings.find(b => b.id === bookingId)
  const navigate = useNavigate()
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState('')
  const cancellingRef = useRef(false)
  if (!booking) return <p>Booking not found.</p>
  const service = services.find(s => String(s.id) === booking.serviceId)
  const now = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date()).replace(' ', 'T')
  const canEdit = ['requested', 'confirmed'].includes(booking.status) && `${booking.date}T${booking.time}` > now
  async function cancel() {
    if (cancellingRef.current) return
    if (!canEdit) return
    if (!window.confirm('Cancel this booking?')) return
    cancellingRef.current = true
    setCancelling(true)
    setError('')
    try {
      await updateBooking(booking.id, { status: 'cancelled' })
      navigate('/bookings', { state: {
        message: 'Booking cancelled successfully.',
        period: 'past'
      } })
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to cancel booking. Please try again.')
    } finally {
      cancellingRef.current = false
      setCancelling(false)
    }
  }
  return <div className="booking-content">
    <h1>Booking details</h1>
    <div className="booking-card"><strong>{booking.status}</strong>
      <p>{service?.title} · {service?.provider}</p><p>{booking.date} · {booking.time}</p>
      <p>${service?.price} / {service?.priceUnit}</p>
    </div>
    <h2>Your provider</h2>
    <img className="booking-hero" src={`https://picsum.photos/seed/provider-${booking.serviceId}/900/550`} alt="Placeholder provider" />
    <p>{service?.provider}</p>
    <h2>Your request</h2><p>{booking.notes || 'No additional notes.'}</p>
    {error && <p className="booking-error" role="alert">{error}</p>}
    {canEdit && <>
      {!cancelling && <Link className="booking-button" to={`/bookings/${booking.id}/reschedule`}>Reschedule booking</Link>}
      <button className="booking-button danger" onClick={cancel} disabled={cancelling}>{cancelling ? 'Cancelling...' : 'Cancel booking'}</button>
    </>}
  </div>
}
