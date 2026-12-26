import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './components/Toast'
import Navbar from './components/Navbar'
import Loading from './components/Loading'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Register from './pages/Register'
import StudentDashboard from './pages/StudentDashboard'
import StudentCourse from './pages/StudentCourse'
import StudentAssignment from './pages/StudentAssignment'
import ProfessorDashboard from './pages/ProfessorDashboard'
import ProfessorCourse from './pages/ProfessorCourse'
import ProfessorAssignment from './pages/ProfessorAssignment'

function Home() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  return <Navigate to={user ? user.redirectTo : '/login'} replace />
}

const student = (el) => <ProtectedRoute role="student">{el}</ProtectedRoute>
const professor = (el) => <ProtectedRoute role="professor">{el}</ProtectedRoute>

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-6">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/student" element={student(<StudentDashboard />)} />
            <Route path="/student/courses/:id" element={student(<StudentCourse />)} />
            <Route path="/student/assignments/:id" element={student(<StudentAssignment />)} />
            <Route path="/professor" element={professor(<ProfessorDashboard />)} />
            <Route path="/professor/courses/:id" element={professor(<ProfessorCourse />)} />
            <Route path="/professor/assignments/:id" element={professor(<ProfessorAssignment />)} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
      </ToastProvider>
    </AuthProvider>
  )
}
