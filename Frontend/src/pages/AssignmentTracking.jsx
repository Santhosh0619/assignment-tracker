import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import ProgressBar from '../components/ProgressBar'
import Badge from '../components/Badge'
import Loading from '../components/Loading'
import Alert from '../components/Alert'
import { formatDate } from '../utils/format'

export default function AssignmentTracking() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/assignments/${id}/tracking`).then(setData).catch((e) => setError(e.message))
  }, [id])

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />

  const total = data.groups.reduce((n, g) => n + g.total, 0)
  const done = data.groups.reduce((n, g) => n + g.done, 0)

  return (
    <div className="space-y-5">
      <Link to="/admin" className="text-sm text-indigo-600 hover:underline">← Back to dashboard</Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{data.assignment.title}</h1>
        <p className="text-sm text-slate-500">Due {formatDate(data.assignment.dueDate)}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-1 text-sm font-medium">Overall</p>
        <ProgressBar done={done} total={total} />
      </div>

      {data.groups.length === 0 ? (
        <p className="py-8 text-center text-slate-500">No groups are assigned to this yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.groups.map((g) => (
            <div key={g.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">{g.name}</h2>
                {g.done === g.total ? <Badge color="green">Complete</Badge> : <Badge color="amber">In progress</Badge>}
              </div>
              <div className="mt-2"><ProgressBar done={g.done} total={g.total} /></div>
              <ul className="mt-3 divide-y divide-slate-100">
                {g.members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <p className="font-medium">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.studentCode} · {m.email}</p>
                    </div>
                    {m.confirmed ? (
                      <span className="text-right text-xs text-green-700">
                        Confirmed<br />{formatDate(m.confirmedAt)}
                      </span>
                    ) : (
                      <Badge>Not yet</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
