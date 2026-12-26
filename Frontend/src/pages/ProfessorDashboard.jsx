import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import CourseCard from '../components/CourseCard'
import StatCard from '../components/StatCard'
import DonutChart from '../components/DonutChart'
import Modal from '../components/Modal'
import Button from '../components/Button'
import Alert from '../components/Alert'
import { CardSkeletons } from '../components/Loading'

const inputClass =
  'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

export default function ProfessorDashboard() {
  const { user } = useAuth()
  const toast = useToast()
  const [courses, setCourses] = useState(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ code: '', title: '', description: '' })
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api.get('/courses/mine').then((d) => setCourses(d.courses)).catch((e) => setError(e.message))
  }, [])
  useEffect(load, [load])

  async function createCourse(e) {
    e.preventDefault()
    setFormError('')
    setBusy(true)
    try {
      await api.post('/courses', form)
      toast('Course created')
      setOpen(false)
      setForm({ code: '', title: '', description: '' })
      load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const sum = (k) => (courses || []).reduce((n, c) => n + c[k], 0)

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="animate-fade-up">
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Welcome, {user.name}</h1>
          <p className="text-slate-500">Your courses and how students are doing.</p>
        </div>
        <Button onClick={() => setOpen(true)}>+ New course</Button>
      </div>

      <Alert>{error}</Alert>

      {courses && (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="grid grid-cols-2 gap-4 lg:col-span-4 lg:grid-cols-4">
            <StatCard label="Courses" value={courses.length} />
            <StatCard label="Enrollments" value={sum('students')} hint="students across courses" />
            <StatCard label="Assignments" value={sum('assignments')} />
            <StatCard label="Overdue" value={sum('overdue')} tone="red" hint="not yet acknowledged" />
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <DonutChart done={sum('done')} total={sum('total')} label="acknowledged" />
          </div>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Courses you teach</h2>
        {!courses ? (
          <CardSkeletons />
        ) : courses.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            No courses yet. Create your first one.
          </p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c, i) => (
              <div key={c.id} className="space-y-0">
                <CourseCard course={c} index={i} role="professor" to={`/professor/courses/${c.id}`} />
                <div className="mt-2 flex gap-2 px-1 text-xs">
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-700">{c.done} acknowledged</span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">{c.pending} pending</span>
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">{c.overdue} overdue</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {open && (
        <Modal title="Create a course" onClose={() => setOpen(false)}>
          <form onSubmit={createCourse} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Course code</label>
              <input className={inputClass} placeholder="CS201" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Title</label>
              <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <textarea rows={3} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <Alert>{formError}</Alert>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button loading={busy}>Create course</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
