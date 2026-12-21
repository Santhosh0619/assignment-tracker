import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Navbar from './components/Navbar'
import Loading from './components/Loading'
import Login from './pages/Login'
import Register from './pages/Register'
import ProtectedRoute from './components/ProtectedRoute'
import StudentDashboard from './pages/StudentDashboard'
import MyGroup from './pages/MyGroup'
import AdminDashboard from './pages/AdminDashboard'
import AssignmentForm from './pages/AssignmentForm'
import AssignmentTracking from './pages/AssignmentTracking'

function Home() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />
}

export default function App() {
  return (
    <AuthProvider>
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/dashboard"
            element={<ProtectedRoute role="student"><StudentDashboard /></ProtectedRoute>}
          />
          <Route
            path="/group"
            element={<ProtectedRoute role="student"><MyGroup /></ProtectedRoute>}
          />
          <Route
            path="/admin"
            element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>}
          />
          <Route
            path="/admin/assignments/new"
            element={<ProtectedRoute role="admin"><AssignmentForm /></ProtectedRoute>}
          />
          <Route
            path="/admin/assignments/:id/edit"
            element={<ProtectedRoute role="admin"><AssignmentForm /></ProtectedRoute>}
          />
          <Route
            path="/admin/assignments/:id/tracking"
            element={<ProtectedRoute role="admin"><AssignmentTracking /></ProtectedRoute>}
          />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </AuthProvider>
  )
}
