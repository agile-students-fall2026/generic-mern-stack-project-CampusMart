import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import axios from 'axios'
import ServiceCard from './ServiceCard'
import './Profile.css'

export default function ProviderProfile({ services }) {
  const { id } = useParams()
  const [provider, setProvider] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    axios.get(`/api/profile/${id}`)
      .then(response => setProvider(response.data))
      .catch(err => setError(err.response?.data?.error ?? 'Could not load this profile.'))
  }, [id])

  if (error) return <p>{error}</p>
  if (!provider) return <p>Loading...</p>

  const activeServices = services.filter(service => service.userId === provider.id && service.status === 'Active')

  return (
    <>
      <h1>{provider.full_name}</h1>
      <img className="profile-photo" src={provider.profile_picture} alt={provider.full_name} />
      <h3>{provider.university}</h3>
      {provider.major && <p>Major: {provider.major}</p>}
      {provider.contact && <p>Contact: {provider.contact}</p>}
      <h2>About</h2>
      <p>{provider.bio || 'No bio yet.'}</p>
      <h2>Services offered</h2>
      {activeServices.length === 0 && <p>No active services.</p>}
      {activeServices.map(service => <ServiceCard key={service.id} details={service} />)}
    </>
  )
}