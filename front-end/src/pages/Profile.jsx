import ProfileServiceCard from './ProfileServiceCard'
import { Link } from 'react-router'
import axios from "axios"
import './Profile.css'
import './Header.css'
import { useEffect, useState } from 'react'

export default function Profile(props) {
  const profile1 = props.profile
  const bookings = props.bookings ?? []
  const now = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(new Date()).replace(' ', 'T')
  const upcomingAsClient = bookings.filter(b =>
    b.role === 'customer' && ['requested', 'confirmed'].includes(b.status) && `${b.date}T${b.time}` > now).length
  const pendingRequests = bookings.filter(b =>
    b.role === 'provider' && b.status === 'requested' && `${b.date}T${b.time}` > now).length
  const [userServices, setUserServices] = useState([])
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const numListings = userServices.length

  useEffect(() => {
    axios.get("/api/profile/me/services")
      .then(response => setUserServices(response.data))
      .catch(console.error)
  }, [])

  async function handleLogOut(){
    setLogoutError('')
    setLoggingOut(true)
    try {
      await axios.post("/api/auth/logout")
      props.setUser(null)
    } catch {
      setLogoutError("Could not log out. Please try again.")
      setLoggingOut(false)
    }
  }

  return (
    <>
      <header className="site-header">
        <strong>CampusMart</strong>
        <button className="logout-button" type="button" onClick={handleLogOut} disabled={loggingOut}>
          {loggingOut ? 'Logging out…' : 'Log Out'}
        </button>
      </header>
      {logoutError && <p className="error" role="alert">{logoutError}</p>}
      
      <h1>{profile1["full_name"]}</h1>
      <img className="profile-photo" src={profile1["profile_picture"]} alt="Profile" />
      <h3>{profile1["university"]}</h3>
      {profile1["major"] && <p>Major: {profile1["major"]}</p>}
      {profile1["contact"] && <p>Contact: {profile1["contact"]}</p>}
      <p>{profile1["email"]}</p>
      <p>{profile1["bio"]}</p>
      <Link className="profile-button" to="/profile/edit">Edit Profile</Link>
      <h2>Offered Services</h2>
      {userServices.map(service => <ProfileServiceCard key={service.id} service={service}/>)}
      <Link className="profile-button" to="/profile/services">Manage my services · {numListings} listings</Link>
      <h2>Past Requested Services</h2>
      <h2>Manage Bookings</h2>
      <div className="profile-button-row">
        <Link className="profile-button" to="/bookings" state={{ view: 'mine' }}>As client · {upcomingAsClient} upcoming</Link>
        <Link className="profile-button" to="/bookings" state={{ view: 'received' }}>As provider · {pendingRequests} requests</Link>
      </div>
    </>
  )

}