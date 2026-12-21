import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Alert from '../components/Alert'

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register'
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = isRegister
        ? await register(form.name, form.email, form.password)
        : await login(form.email, form.password)
      navigate(user.role === 'admin' ? '/admin' : '/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto mt-12 w-full max-w-md px-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">
          {isRegister ? 'Create student account' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isRegister
            ? 'Sign up to join a group and track your assignments.'
            : 'Log in as a student or professor.'}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label className="mb-1 block text-sm font-medium">Full name</label>
              <input className={inputClass} value={form.name} onChange={set('name')} required />
            </div>
          )}
          <div>
            <label className="mb-1 block text-sm font-medium">Email</label>
            <input type="email" className={inputClass} value={form.email} onChange={set('email')} required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Password</label>
            <input
              type="password"
              className={inputClass}
              value={form.password}
              onChange={set('password')}
              minLength={6}
              required
            />
          </div>
          <Alert>{error}</Alert>
          <button
            disabled={busy}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? 'Please wait...' : isRegister ? 'Sign up' : 'Log in'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          {isRegister ? (
            <>Already have an account? <Link to="/login" className="font-medium text-indigo-600">Log in</Link></>
          ) : (
            <>New student? <Link to="/register" className="font-medium text-indigo-600">Create an account</Link></>
          )}
        </p>
      </div>
    </div>
  )
}
