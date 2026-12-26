import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import GroupPanel from '../components/GroupPanel'
import { StatusBadge, TypeBadge } from '../components/Badge'
import ProgressBar from '../components/ProgressBar'
import Loading from '../components/Loading'
import Alert from '../components/Alert'
import { formatDate, timeLeft } from '../utils/format'

export default function StudentCourse() {
  const { id } = useParams()
  const [course, setCourse] = useState(null)
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    Promise.all([api.get(`/courses/${id}`), api.get(`/courses/${id}/assignments`)])
      .then(([c, a]) => {
        setCourse(c.course)
        setList(a.assignments)
      })
      .catch((e) => setError(e.message))
  }, [id])
  useEffect(load, [load])

  if (error) return <Alert>{error}</Alert>
  if (!course || !list) return <Loading />

  const done = list.filter((a) => a.status === 'acknowledged').length
  const hasGroupWork = list.some((a) => a.submissionType === 'group')

  return (
    <div className="space-y-6">
      <Link to="/student" className="text-sm text-indigo-600 hover:underline">← All courses</Link>
      <div className="animate-fade-up rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-white shadow-lg">
        <p className="text-sm font-medium text-indigo-200">{course.code} · {course.professorName}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{course.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-indigo-100">{course.description}</p>
        <div className="mt-4 max-w-sm rounded-xl bg-white/15 p-3">
          <ProgressBar done={done} total={list.length} label={false} />
          <p className="mt-1 text-xs text-indigo-50">{done} of {list.length} assignments acknowledged</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900">Assignments</h2>
          {list.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">No assignments yet.</p>}
          {list.map((a, i) => (
            <Link
              key={a.id}
              to={`/student/assignments/${a.id}`}
              style={{ animationDelay: `${i * 60}ms` }}
              className="animate-fade-up block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{a.title}</h3>
                <StatusBadge status={a.status} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <TypeBadge type={a.submissionType} />
                <span>Due {formatDate(a.dueDate)}</span>
                <span className={a.status === 'overdue' ? 'font-medium text-red-600' : ''}>({timeLeft(a.dueDate)})</span>
              </div>
              {a.status === 'acknowledged' && (
                <p className="mt-2 text-xs text-green-700">Acknowledged by {a.acknowledgedBy}</p>
              )}
            </Link>
          ))}
        </section>

        <aside className="space-y-4">
          <GroupPanel courseId={course.id} onChange={load} />
          {!hasGroupWork && <p className="text-xs text-slate-400">No group assignments in this course right now.</p>}
        </aside>
      </div>
    </div>
  )
}
