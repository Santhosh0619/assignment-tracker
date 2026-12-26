import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { StatusBadge, TypeBadge } from '../components/Badge'
import ProgressBar from '../components/ProgressBar'
import Loading from '../components/Loading'
import Alert from '../components/Alert'
import { formatDate } from '../utils/format'

const tabs = [
  ['all', 'All', 'slate'],
  ['acknowledged', 'Acknowledged', 'green'],
  ['pending', 'Pending', 'amber'],
  ['overdue', 'Overdue', 'red'],
]
const tabColor = {
  slate: 'data-[on=true]:border-slate-500 data-[on=true]:bg-slate-100',
  green: 'data-[on=true]:border-green-500 data-[on=true]:bg-green-50',
  amber: 'data-[on=true]:border-amber-500 data-[on=true]:bg-amber-50',
  red: 'data-[on=true]:border-red-500 data-[on=true]:bg-red-50',
}

export default function ProfessorAssignment() {
  const { id } = useParams()
  const [filter, setFilter] = useState('all')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/assignments/${id}/submissions?status=${filter}`).then(setData).catch((e) => setError(e.message))
  }, [id, filter])

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />

  const { assignment: a, counts, submissions } = data

  return (
    <div className="space-y-5">
      <Link to={`/professor/courses/${a.courseId}`} className="text-sm text-indigo-600 hover:underline">← Back to course</Link>
      <div className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2"><TypeBadge type={a.submissionType} /></div>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{a.title}</h1>
        <p className="text-sm text-slate-500">Due {formatDate(a.dueDate)}</p>
        <div className="mt-4 max-w-md"><ProgressBar done={counts.acknowledged} total={counts.all} /></div>
        {a.submissionType === 'group' && (
          <p className="mt-2 text-xs text-slate-500">Group assignment: when a leader acknowledges, every member of the group shows as acknowledged.</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tabs.map(([k, label, color]) => (
          <button key={k} data-on={filter === k} onClick={() => setFilter(k)}
            className={`rounded-xl border-2 border-transparent bg-white p-3 text-left shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 ${tabColor[color]}`}>
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-2xl font-bold">{counts[k]}</p>
          </button>
        ))}
      </div>

      <div className="animate-fade-up overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm" key={filter}>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2">Student</th><th className="px-4 py-2">Group</th>
              <th className="px-4 py-2">Status</th><th className="px-4 py-2">Acknowledged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {submissions.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5"><p className="font-medium">{s.name}</p><p className="text-xs text-slate-500">{s.studentCode} · {s.email}</p></td>
                <td className="px-4 py-2.5">{s.groupName ? <>{s.groupName} {s.isLeader && '👑'}</> : <span className="text-slate-400">no group</span>}</td>
                <td className="px-4 py-2.5"><StatusBadge status={s.status} /></td>
                <td className="px-4 py-2.5 text-xs text-slate-500">
                  {s.acknowledgedAt ? <>{formatDate(s.acknowledgedAt)}<br />by {s.acknowledgedBy}</> : '-'}
                </td>
              </tr>
            ))}
            {submissions.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No students in this status.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
