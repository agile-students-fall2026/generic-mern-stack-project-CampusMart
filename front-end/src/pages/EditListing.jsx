import { useEffect, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate, useParams } from 'react-router'
import Header from './Header'
import './Profile.css'
import './EditProfile.css'
import './EditListing.css'

const DAY_OPTIONS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const OTHER = '__other__'

const PRICE_UNIT_OPTIONS = [
    { value: '30 minutes', label: 'Per 30 minutes' },
    { value: 'hour', label: 'Per hour' },
    { value: 'day', label: 'Per day' },
    { value: 'week', label: 'Per week' },
    { value: 'session', label: 'Per session' },
    { value: 'item', label: 'Per item' },
]

function EditListingForm({ service, updateService, removeService }) {
    const navigate = useNavigate()

    const [title, setTitle] = useState(service.title)
    const [category, setCategory] = useState(service.category)
    const [description, setDescription] = useState(service.description || '')
    const [price, setPrice] = useState(service.price)
    const [priceUnit, setPriceUnit] = useState(service.priceUnit)
    const [workSample, setWorkSample] = useState(service.workSample || null)
    const [days, setDays] = useState(service.availability.days)
    const [startTime, setStartTime] = useState(service.availability.startTime)
    const [endTime, setEndTime] = useState(service.availability.endTime)
    const [error, setError] = useState('')
    const [categories, setCategories] = useState([])
    const [customCategory, setCustomCategory] = useState('')

    useEffect(() => {
        axios.get('/api/categories')
            .then(response => setCategories(response.data))
            .catch(() => setCategories([]))
    }, [])

    // show the listing's own category even before the list loads
    const categoryOptions = categories.includes(service.category) ? categories : [service.category, ...categories]

    function handleSampleChange(event) {
        const file = event.target.files[0]
        if (file) {
            setWorkSample(URL.createObjectURL(file))
        }
    }

    function toggleDay(day) {
        setDays(days.includes(day) ? days.filter(d => d !== day) : [...days, day])
    }

    async function saveChanges(changes) {
        try {
            await updateService(service.id, changes)
            setError('')
            return true
        } catch (err) {
            setError(err.response?.data?.error ?? "Couldn't save your listing.")
            return false
        }
    }

    async function handleSubmit(event) {
        event.preventDefault()
        if (!title.trim()) {
            setError('Enter a service title.')
            return
        }
        if (days.length === 0) {
            setError('Choose at least one available day.')
            return
        }
        if (startTime >= endTime) {
            setError('End time must be after start time.')
            return
        }
        const finalCategory = category === OTHER ? customCategory.trim() : category
        if (!finalCategory) {
            setError('Enter a category.')
            return
        }
        const saved = await saveChanges({
            title: title.trim(),
            category: finalCategory,
            description: description.trim(),
            price: Number(price),
            priceUnit,
            workSample,
            availability: {
                days: DAY_OPTIONS.filter(day => days.includes(day)),
                startTime,
                endTime,
            },
        })
        if (saved) navigate('/profile/services')
    }

    function togglePaused() {
        saveChanges({ status: service.status === 'Paused' ? 'Active' : 'Paused' })
    }

    function removeListing() {
        removeService(service.id)
        navigate('/profile/services')
    }

    return (
        <form className="edit-profile" onSubmit={handleSubmit}>
            <h1>Edit Listing</h1>
            <p className="edit-listing-summary">{service.title} · {service.status}</p>

            <label className="edit-profile-field">
                <span>Service title</span>
                <input value={title} onChange={event => setTitle(event.target.value)} required />
            </label>

            <label className="edit-profile-field">
                <span>Category</span>
                <select value={category} onChange={event => setCategory(event.target.value)}>
                    {categoryOptions.map(option => <option key={option} value={option}>{option}</option>)}
                    <option value={OTHER}>Other...</option>
                </select>
            </label>

            {category === OTHER && (
                <label className="edit-profile-field">
                    <span>New category</span>
                    <input
                        value={customCategory}
                        onChange={event => setCustomCategory(event.target.value)}
                        maxLength={30}
                        required
                    />
                </label>
            )}

            <label className="edit-profile-field">
                <span>Description</span>
                <textarea rows="3" value={description} onChange={event => setDescription(event.target.value)} />
            </label>

            <label className="edit-profile-field">
                <span>Price ($)</span>
                <input type="number" min="0" step="0.01" value={price} onChange={event => setPrice(event.target.value)} required />
            </label>

            <label className="edit-profile-field">
                <span>Pricing unit</span>
                <select value={priceUnit} onChange={event => setPriceUnit(event.target.value)}>
                    {PRICE_UNIT_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
            </label>

            <img
                className="edit-profile-photo"
                src={workSample || `https://picsum.photos/seed/${service.id}/400/240`}
                alt="Work sample"
            />

            <div className="profile-button-row">
                <label className="profile-button">
                    Add sample
                    <input type="file" accept="image/*" onChange={handleSampleChange} hidden />
                </label>
                <button className="profile-button" type="button" onClick={() => setWorkSample(null)}>
                    Remove sample
                </button>
            </div>

            <fieldset className="edit-listing-days">
                <legend>Available days</legend>
                {DAY_OPTIONS.map(day => (
                    <label key={day}>
                        <input type="checkbox" checked={days.includes(day)} onChange={() => toggleDay(day)} />
                        {day}
                    </label>
                ))}
            </fieldset>

            <div className="edit-listing-times">
                <label className="edit-profile-field">
                    <span>Start time</span>
                    <input type="time" value={startTime} onChange={event => setStartTime(event.target.value)} required />
                </label>
                <label className="edit-profile-field">
                    <span>End time</span>
                    <input type="time" value={endTime} onChange={event => setEndTime(event.target.value)} required />
                </label>
            </div>

            {error && <p className="edit-listing-error" role="alert">{error}</p>}

            <button className="profile-button" type="submit">Save changes</button>
            <Link className="profile-button" to="/profile/services">Cancel</Link>

            <div className="profile-button-row">
                <button className="profile-button" type="button" onClick={togglePaused}>
                    {service.status === 'Paused' ? 'Reactivate listing' : 'Pause listing'}
                </button>
                <button className="profile-button" type="button" onClick={removeListing}>Remove listing</button>
            </div>
        </form>
    )
}

export default function EditListing(props) {
    const { serviceId } = useParams()
    const service = props.services.find(s => String(s.id) === serviceId)
    const isMine = service && service.userId === props.profile.id

    return (
        <>
            <Header />
            {isMine
                ? <EditListingForm
                    key={service.id}
                    service={service}
                    updateService={props.updateService}
                    removeService={props.removeService}
                />
                : <p>Service not found. <Link to="/profile/services">Back to my services</Link></p>}
        </>
    )
}
