import { useEffect, useState } from 'react'
import axios from 'axios'
import Header from './Header'
import './EditProfile.css'
import { useNavigate } from 'react-router'

export default function CreateListing({userId, addService}) {
    const navigate = useNavigate()
    const [categories, setCategories] = useState([])
    const [categoryChoice, setCategoryChoice] = useState("")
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
        await addService(data)
        navigate("/profile/services")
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
                <button className="profile-button" type="submit">Create listing</button>
            </form>
        </>
    )
}