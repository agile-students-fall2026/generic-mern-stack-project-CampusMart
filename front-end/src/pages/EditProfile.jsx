import { useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router'
import './Profile.css'
import './EditProfile.css'


export default function EditProfile(props) {
    const navigate = useNavigate()

    const [fullName, setFullName] = useState(props.profile.full_name)
    const [bio, setBio] = useState(props.profile.bio)
    const [university, setUniversity] = useState(props.profile.university)
    const [major, setMajor] = useState(props.profile.major ?? '')
    const [contact, setContact] = useState(props.profile.contact ?? '')
    const [photo, setPhoto] = useState(null)
    const [preview, setPreview] = useState(props.profile.profile_picture)

    function handlePhotoChange(event) {
        const file = event.target.files[0]
        if (!file) return
        setPhoto(file)
        setPreview(URL.createObjectURL(file))
    }
    
    const [error, setError] = useState(null)

    async function handleSubmit(event) {
        event.preventDefault()
        try {
            const data = new FormData()
            data.append("full_name", fullName.trim())
            data.append("bio", bio.trim())
            data.append("university", university.trim())
            data.append("major", major.trim())
            data.append("contact", contact.trim())
            if (photo) data.append("photo", photo)

            const response = await axios.patch("/api/profile/me", data)
            props.setProfile(response.data)
            navigate('/profile')
        } catch (err) {
            setError(err.response?.data?.error ?? "Couldn't save your profile.")
        }
       
    }

    return (
        <form className="edit-profile" onSubmit={handleSubmit}>
            <h1>Edit Profile</h1>
            {error && <p className="edit-profile-error">{error}</p>}
            <img className="profile-photo" src={preview} alt="Profile" />
            <label className="profile-button">
                Upload photo
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} hidden />
            </label>

            <label className="edit-profile-field">
                <span>Full name</span>
                <input value={fullName} onChange={event => setFullName(event.target.value)} required />
            </label>

            <label className="edit-profile-field">
                <span>Bio</span>
                <textarea rows="3" value={bio} onChange={event => setBio(event.target.value)} />
            </label>

            <label className="edit-profile-field">
                <span>University</span>
                <input value={university} onChange={event => setUniversity(event.target.value)} required />
            </label>

            <label className="edit-profile-field">
                <span>Major</span>
                <input value={major} onChange={event => setMajor(event.target.value)} maxLength={100} />
            </label>

            <label className="edit-profile-field">
                <span>Contact info</span>
                <input value={contact} onChange={event => setContact(event.target.value)} maxLength={100} placeholder="Phone, Instagram, etc." />
            </label>

            <label className="edit-profile-field">
                <span>University email</span>
                <input type="email" value={props.profile.email} readOnly />
            </label>

            <p className="edit-profile-note">Your email can't be changed here.</p>

            <button className="profile-button" type="submit">Save Profile</button>
            <Link className="profile-button" to="/profile">Cancel</Link>
        </form>
    )
}
