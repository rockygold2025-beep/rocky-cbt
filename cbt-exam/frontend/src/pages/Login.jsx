import { useEffect, useState } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { login, register, getSiteStatus } from '../api'
import { Notice } from '../components/UI'
import { RockyMark, useSpotlight } from '../components/Fx'
import ThemeToggle from '../components/ThemeToggle'

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [siteOn, setSiteOn] = useState(true)

  useSpotlight()

  useEffect(() => {
    getSiteStatus().then((d) => setSiteOn(d.enabled !== false)).catch(() => {})
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    if (mode === 'register' && password !== confirm) return setError('Passwords do not match.')
    if (username.trim().length < 3) return setError('Username needs at least 3 characters.')
    if (password.length < 6) return setError('Password needs at least 6 characters.')
    setBusy(true)
    try {
      if (mode === 'register') {
        await register({ username: username.trim(), password, role: 'student' })
        setSuccess('Account created. Sign in now.')
        setMode('login')
        setPassword('')
        setConfirm('')
      } else {
        onLogin(await login({ username: username.trim(), password }))
      }
    } catch (err) {
      setError(err.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-unique">
      <ThemeToggle />
      <section className="login-left">
        <div className="login-stamp"><span className="pulse-dot" /> ROCKY EXAM · {new Date().getFullYear()}</div>
        <h1>Write with<br /><span className="gradient-text">focus.</span></h1>
        <p className="login-tag">A private assessment space for institutions that care about fairness and clarity.</p>
        <div className="login-rule" />
        <ul className="login-bullets">
          <li>Timed, fullscreen sessions</li>
          <li>Shuffled papers per candidate</li>
          <li>Keyboard-first navigation with flag-for-review</li>
          <li>Instant score, grade and answer review</li>
        </ul>

        <div className="showcase" aria-hidden="true">
          <div className="sc-top"><span className="sc-chip">Q 04 / 20</span><span className="sc-time">12:48</span></div>
          <p className="sc-q">Which gas makes up most of Earth's atmosphere?</p>
          <div className="sc-opt"><b>A</b> Oxygen</div>
          <div className="sc-opt picked"><b>B</b> Nitrogen</div>
          <div className="sc-opt"><b>C</b> Argon</div>
          <div className="sc-foot"><span>Flagged 1</span><span className="sc-bar"><i /></span></div>
        </div>
      </section>

      <section className="login-right">
        {!siteOn && mode !== 'login' && (
          <div className="offline-banner">Student registration is paused while the portal is offline.</div>
        )}
        <div className="login-card">
          <div className="login-logo"><RockyMark size={30} /><span>Rocky Exam</span></div>
          <div className="login-tabs">
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Sign in</button>
            <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Register</button>
          </div>
          <Notice>{error}</Notice>
          <Notice type="success">{success}</Notice>
          <form onSubmit={handleSubmit} className="login-form">
            <label>Username</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username" required />
            <label>Password</label>
            <div className="pw">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required />
              <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {mode === 'register' && (
              <>
                <label>Confirm</label>
                <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" required />
              </>
            )}
            <button className="btn btn-primary full" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Enter workspace' : 'Create student account'}
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}