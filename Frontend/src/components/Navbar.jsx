import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:text-slate-900'
  }`

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <Link to="/" className="text-lg font-bold text-indigo-600">
          Assignment Tracker
        </Link>

        {user && (
          <nav className="flex flex-wrap items-center gap-1">
            {user.role === 'student' ? (
              <>
                <NavLink to="/dashboard" className={linkClass}>Assignments</NavLink>
                <NavLink to="/group" className={linkClass}>My group</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/admin" end className={linkClass}>Dashboard</NavLink>
                <NavLink to="/admin/assignments/new" className={linkClass}>New assignment</NavLink>
              </>
            )}
            <span className="ml-2 hidden text-sm text-slate-500 sm:inline">
              {user.name} ({user.role === 'admin' ? 'Professor' : user.studentCode})
            </span>
            <button
              onClick={handleLogout}
              className="ml-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100"
            >
              Log out
            </button>
          </nav>
        )}
      </div>
    </header>
  )
}
