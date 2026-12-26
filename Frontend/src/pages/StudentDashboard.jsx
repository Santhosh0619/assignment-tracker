import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import CourseCard from '../components/CourseCard'
import StatCard from '../components/StatCard'
import Badge from '../components/Badge'
import Button from '../components/Button'
import Alert from '../components/Alert'
import { CardSkeletons } from '../components/Loading'

export default function StudentDashboard() {
  const { user } = useAuth()
  const toast = useToast()
  const [mine, setMine] = useState(null)
  const [available, setAvailable] = useState([])
  const [error, setError] = useState('')
  const [enrolling, setEnrolling] = useState(null)

  const load = useCallback(() => {
    Promise.all([api.get('/courses/mine'), api.get('/courses/available')])
      .then(([a, b]) => {
        setMine(a.courses)
        setAvailable(b.courses)
      })
      .catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  async function enroll(c) {
    setEnrolling(c.id)
    try {
      await api.post(`/courses/${c.id}/enroll`)
      toast(`Enrolled in ${c.code}`)
      load()
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setEnrolling(null)
    }
  }

  const sum = (k) => (mine || []).reduce((n, c) => n + c[k], 0)

  return (
    <div className="space-y-8">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Hi {user.name.split(' ')[0]} 👋</h1>
        <p className="text-slate-500">Here are your courses. Open one to see its assignments.</p>
      </div>

      <Alert>{error}</Alert>

      {mine && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Courses" value={mine.length} />
          <StatCard label="Acknowledged" value={sum('done')} tone="green" />
          <StatCard label="Pending" value={sum('pending')} tone="amber" />
          <StatCard label="Overdue" value={sum('overdue')} tone="red" />
        </div>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">My courses</h2>
        {!mine ? (
          <CardSkeletons />
        ) : mine.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            You are not enrolled in any course yet. Pick one below.
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((c, i) => (
              <CourseCard key={c.id} course={c} index={i} role="student" to={`/student/courses/${c.id}`} />
            ))}
          </div>
        )}
      </section>

      {available.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Browse courses</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((c) => (
              <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <Badge color="slate">{c.code}</Badge>
                <h3 className="mt-2 font-semibold text-slate-900">{c.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{c.professorName} · {c.students} students</p>
                <Button variant="outline" className="mt-4 w-full" loading={enrolling === c.id} onClick={() => enroll(c)}>
                  Enroll
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
