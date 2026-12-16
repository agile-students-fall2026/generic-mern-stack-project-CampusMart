import { useEffect, useState } from 'react'
import axios from 'axios'
import Header from './Header'
import './EditProfile.css'
import { useNavigate } from 'react-router'

export default function CreateListing({userId, addService}) {
    const navigate = useNavigate()
    const [categories, setCategories] = useState([])
    const [categoryChoice, setCategoryChoice] = useState("")
    const [error, setError] = useState('')
    const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    const OTHER = "__other__"

    useEffect(() => {
        async function getCategories() {
            const response = await axios.get("/api/categories")
            setCategories(response.data)
        }
        getCategories()
    }, [])

    async function handleSubmit(event) {
        event.preventDefault()

        const form = event.currentTarget
        const data = new FormData(form)

        data.set("title", form.elements.title.value.trim())
        data.set("description", form.elements.description.value.trim())
        data.set("userId", userId)
        
        if (categoryChoice === OTHER) {
            data.set("category", form.elements.customCategory.value.trim())
        }
        const days = data.getAll('availableDays')
        const startTime = data.get('startTime')
        const endTime = data.get('endTime')
        const minutes = value => { const [h, m] = value.split(':').map(Number); return h * 60 + m }
        if (!days.length || !startTime || !endTime || minutes(endTime) - minutes(startTime) < 30) {
            setError('Select available days and a time window of at least 30 minutes.')
            return
        }
        data.delete('availableDays')
        data.delete('startTime')
        data.delete('endTime')
        data.set('availability', JSON.stringify({ days, startTime, endTime }))
        setError('')
        try {
            await addService(data)
            navigate('/profile/services')
        } catch (err) {
            setError(err.response?.data?.error || 'Unable to create listing.')
        }
    }

    return (
        <>
            <Header></Header>
            <form className="edit-profile" onSubmit={handleSubmit}>
                <h1>
                    Create Listing
                </h1>

                <label className='edit-profile-field'>
                    <span>
                        Service Title
                    </span>
                    <input name = "title" type="text" required />
                </label>

                <label className="edit-profile-field">
                    <span>Description</span>
                    <textarea name="description" rows="3" />
                </label>

                <label className="edit-profile-field">
                    <span>Category</span>
                    <select name="category" value={categoryChoice} onChange={e => setCategoryChoice(e.target.value)} required>
                        <option value="" disabled>Choose a category</option>
                        {categories.map(category => (
                            <option key={category} value={category}>{category}</option>
                        ))}
                        <option value={OTHER}>Other...</option>
                    </select>
                </label>
                {categoryChoice === OTHER && (
                    <label className="edit-profile-field">
                        <span>New category</span>
                        <input name="customCategory" type="text" maxLength={30} required />
                    </label>
                )}

                <label className='edit-profile-field'>
                    <span>
                        Price ($)
                    </span>
                    <input name='price' type="number" min="0" step="0.01" required />
                </label>

                <label className="edit-profile-field">
                    <span>Pricing unit</span>
                    <select name="priceUnit" defaultValue="" required>
                        <option value="" disabled>Choose a pricing unit</option>
                        <optgroup label="By time">
                            <option value="30 minutes">Per 30 minutes</option>
                            <option value="hour">Per hour</option>
                            <option value="day">Per day</option>
                            <option value="week">Per week</option>
                        </optgroup>
                        <optgroup label="Other">
                            <option value="session">Per session</option>
                            <option value="item">Per item</option>
                        </optgroup>
                    </select>
                </label>

                <label className="edit-profile-field">
                    <span>Service photo (optional)</span>
                    <input type="file" name="photos" accept="image/*" />
                </label>
                <fieldset className="edit-profile-field">
                    <legend>Available days (required)</legend>
                    {weekdays.map(day => <label key={day} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input style={{ width: 'auto' }} type="checkbox" name="availableDays" value={day} />{day}
                    </label>)}
                    <label>Start time <input type="time" name="startTime" required /></label>
                    <label>End time <input type="time" name="endTime" required /></label>
                    <p>New York time. Bookings use 30-minute slots.</p>
                </fieldset>
                {error && <p role="alert" style={{ color: 'red' }}>{error}</p>}
                <button className="profile-button" type="submit">Create listing</button>
            </form>
        </>
    )
}