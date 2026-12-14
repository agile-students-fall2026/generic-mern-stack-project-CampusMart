import { useState } from 'react'
import { Link } from 'react-router'
import './Profile.css'
import './MyServices.css'

export default function MyServices(props) {
    const profile = props.profile
    const [error, setError] = useState('')
    const myServices = props.services.filter(service => service.userId === profile.id)

    async function changeStatus(id, status) {
        try {
            await props.updateService(id, { status })
            setError('')
        } catch (err) {
            setError(err.response?.data?.error ?? "Couldn't update your listing.")
        }
    }

    function removeService(id) {
        props.removeService(id)
    }

    return (
        <section className="my-services">
            <h1>My Services</h1>
            <Link className="profile-button" to="/profile/services/new">Create listing</Link>
            <p className="my-services-count">{myServices.length} listings · Your offered services</p>

            {error && <p role="alert">{error}</p>}
            {myServices.length === 0 && <p>You haven't listed any services yet.</p>}

            {myServices.map(service => (
                <article key={service.id} className="my-service">
                    <img src={service.workSample || `https://picsum.photos/seed/${service.id}/400/240`} alt={service.title} />
                    <h2>{service.title}</h2>
                    <p>{profile.full_name} · {profile.university} · {service.category}</p>
                    <p>
                        ${service.price} / {service.priceUnit} · {service.rating !== null ? `${service.rating} / 5` : 'No reviews yet'} · {service.numReviews} reviews
                    </p>
                    <Link className="my-service-link" to={`/services/${service.id}`}>View service</Link>

                    <h3>{service.status}</h3>
                    <div className="my-service-actions">
                        <Link className="profile-button" to={`/profile/services/${service.id}/edit`}>Edit</Link>
                        {service.status === 'Paused'
                            ? <button className="profile-button" type="button" onClick={() => changeStatus(service.id, 'Active')}>Reactivate</button>
                            : <button className="profile-button" type="button" onClick={() => changeStatus(service.id, 'Paused')}>Pause</button>}
                        <button className="profile-button" type="button" onClick={() => removeService(service.id)}>Remove</button>
                    </div>
                </article>
            ))}

            <Link className="profile-button" to="/profile">Back to profile</Link>
        </section>
    )
}
