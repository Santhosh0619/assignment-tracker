import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Alert from '../components/Alert'
import Button from '../components/Button'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(mode, f) {
  const e = {}
  if (mode === 'register' && f.name.trim().length < 2) e.name = 'Enter your full name'
  if (!EMAIL_RE.test(f.email)) e.email = 'Enter a valid email address'
  if (mode === 'register') {
    if (f.password.length < 6) e.password = 'Use at least 6 characters'
    if (f.confirm !== f.password) e.confirm = 'Passwords do not match'
  } else if (!f.password) {
    e.password = 'Enter your password'
  }
  return e
}

// 0 to 4 for the little strength meter
function strength(p) {
  let s = 0
  if (p.length >= 6) s++
  if (p.length >= 10) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++
  return s
}

function Field({ label, error, children }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {error && <p className="animate-fade-up mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

const input = (bad) =>
  `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-4 ${
    bad ? 'border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
  }`

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [touched, setTouched] = useState({})
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const errors = validate(mode, form)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const blur = (k) => () => setTouched({ ...touched, [k]: true })
  const err = (k) => (touched[k] ? errors[k] : '')
  const s = strength(form.password)

  async function submit(e) {
    e.preventDefault()
    setTouched({ name: true, email: true, password: true, confirm: true })
    setError('')
    if (Object.keys(errors).length) return
    setBusy(true)
    try {
      const user = isRegister
        ? await register(form.name.trim(), form.email.trim(), form.password)
        : await login(form.email.trim(), form.password)
      // the backend tells us where this role belongs
      navigate(user.redirectTo, { replace: true })
    } catch (e2) {
      setError(e2.message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto mt-6 grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl md:mt-12 md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-10 text-white md:flex">
        <div>
          <p className="text-sm font-medium uppercase tracking-widest text-indigo-200">Assignment Tracker</p>
          <h2 className="mt-4 text-3xl font-bold leading-tight">Courses, groups and submissions in one place.</h2>
        </div>
        <ul className="space-y-3 text-sm text-indigo-100">
          <li>✓ Join your courses and see every assignment</li>
          <li>✓ Group leaders acknowledge for the whole team</li>
          <li>✓ Professors track progress live</li>
        </ul>
      </div>

      <div className="animate-fade-up p-6 sm:p-10">
        <h1 className="text-2xl font-bold text-slate-900">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {isRegister ? 'Student sign up. Professors get their account from the admin.' : 'Log in as a student or professor.'}
        </p>

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {isRegister && (
            <Field label="Full name" error={err('name')}>
              <input className={input(err('name'))} value={form.name} onChange={set('name')} onBlur={blur('name')} autoComplete="name" />
            </Field>
          )}
          <Field label="Email" error={err('email')}>
            <input type="email" className={input(err('email'))} value={form.email} onChange={set('email')} onBlur={blur('email')} autoComplete="email" />
          </Field>
          <Field label="Password" error={err('password')}>
            <div className="relative">
              <input
                type={show ? 'text' : 'password'}
                className={input(err('password')) + ' pr-14'}
                value={form.password}
                onChange={set('password')}
                onBlur={blur('password')}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-indigo-600">
                {show ? 'Hide' : 'Show'}
              </button>
            </div>
            {isRegister && form.password && (
              <div className="mt-2 flex gap-1" aria-label="password strength">
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} className={`h-1.5 flex-1 rounded-full transition-colors ${n <= s ? (s <= 1 ? 'bg-red-400' : s <= 2 ? 'bg-amber-400' : 'bg-green-500') : 'bg-slate-200'}`} />
                ))}
              </div>
            )}
          </Field>
          {isRegister && (
            <Field label="Confirm password" error={err('confirm')}>
              <input type={show ? 'text' : 'password'} className={input(err('confirm'))} value={form.confirm} onChange={set('confirm')} onBlur={blur('confirm')} autoComplete="new-password" />
            </Field>
          )}

          <Alert>{error}</Alert>
          <Button loading={busy} className="w-full py-2.5">
            {busy ? 'Please wait...' : isRegister ? 'Create account' : 'Log in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          {isRegister ? (
            <>Already have an account? <Link to="/login" className="font-semibold text-indigo-600">Log in</Link></>
          ) : (
            <>New student? <Link to="/register" className="font-semibold text-indigo-600">Create an account</Link></>
          )}
        </p>
      </div>
    </div>
  )
}
