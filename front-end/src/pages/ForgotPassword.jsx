import { useState } from 'react'
import { Link } from 'react-router'
import axios from 'axios'
import './Login.css'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSending(true)

    try {
      const response = await axios.post('/api/auth/forgot-password', { email })
      setMessage(response.data.message)
    } catch (error) {
      setError(error.response?.data?.error || 'Could not send a reset link. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="login-card">
      <h1>Forgot password</h1>
      <p>Enter your account's email and we'll send you a link to reset your password.</p>

      <form className="login-form" onSubmit={handleSubmit}>
        <label>
          Email
          <input
            name="email" type="email" autoComplete="email"
            value={email} onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        {error && <p className="error" role="alert">{error}</p>}
        {message && <p className="success" role="status">{message}</p>}
        <button type="submit" disabled={sending}>
          {sending ? 'Sending…' : 'Send reset link'}
        </button>
      </form>

      <p>
        Remembered it? <Link to="/login">Back to log in</Link>
      </p>
    </section>
  )
}
