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
    const [error, setError] = useState(null)

    async function handleSubmit(event) {
        event.preventDefault()
        try {
            const response = await axios.patch("/api/profile/me", {
                full_name: fullName.trim(),
                bio: bio.trim(),
                university: university.trim(),
            })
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
            <img className="edit-profile-photo" src={props.profile.profile_picture} alt="Profile" />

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
                <span>University email</span>
                <input type="email" value={props.profile.email} readOnly />
            </label>

            <p className="edit-profile-note">Your email can't be changed here.</p>

            <button className="profile-button" type="submit">Save Profile</button>
            <Link className="profile-button" to="/profile">Cancel</Link>
        </form>
    )
}
