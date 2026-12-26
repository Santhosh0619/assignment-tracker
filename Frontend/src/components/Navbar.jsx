import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
  }`

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-white">✓</span>
          Assignment Tracker
        </Link>

        {user && (
          <>
            <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 sm:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
              ☰
            </button>
            <nav className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-full flex-col gap-1 border-b border-slate-200 bg-white p-3 sm:static sm:flex sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0`}>
              <NavLink to={user.role === 'professor' ? '/professor' : '/student'} end className={linkClass} onClick={() => setOpen(false)}>
                {user.role === 'professor' ? 'My courses' : 'My courses'}
              </NavLink>
              <span className="px-3 text-sm text-slate-500 sm:ml-2">
                {user.name}{' '}
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">
                  {user.role === 'professor' ? 'Professor' : user.studentCode}
                </span>
              </span>
              <button onClick={handleLogout} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100">
                Log out
              </button>
            </nav>
          </>
        )}
      </div>
    </header>
  )
}
