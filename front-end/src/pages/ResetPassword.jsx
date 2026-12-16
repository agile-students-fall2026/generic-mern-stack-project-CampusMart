import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import axios from 'axios'
import './Login.css'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setSaving(true)
    try {
      const response = await axios.post('/api/auth/reset-password', { token, password })
      setMessage(response.data.message)
    } catch (error) {
      setError(error.response?.data?.error || 'Could not reset your password. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!token) {
    return (
      <section className="login-card">
        <h1>Reset password</h1>
        <p className="error">This reset link is missing its code. Open the link from your email again, or ask for a new one.</p>
        <p><Link to="/forgot-password">Get a new reset link</Link></p>
      </section>
    )
  }

  if (message) {
    return (
      <section className="login-card">
        <h1>Password reset</h1>
        <p className="success" role="status">{message}</p>
        <p><Link to="/login">Log in</Link></p>
      </section>
    )
  }

  return (
    <section className="login-card">
      <h1>Reset password</h1>
      <p>Choose a new password for your CampusMart account.</p>

      <form className="login-form" onSubmit={handleSubmit}>
        <label>
          New password
          <input
            name="password" type="password" autoComplete="new-password" minLength={8}
            value={password} onChange={(event) => setPassword(event.target.value)}
            required
          />
          <small className="login-hint">At least 8 characters.</small>
        </label>

        <label>
          Confirm new password
          <input
            name="confirmPassword" type="password" autoComplete="new-password" minLength={8}
            value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </label>

        {error && (
          <p className="error" role="alert">
            {error}{' '}
            {error.includes('expired') && <Link to="/forgot-password">Get a new link</Link>}
          </p>
        )}
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Reset password'}
        </button>
      </form>
    </section>
  )
}
