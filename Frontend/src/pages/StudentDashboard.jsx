import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import AssignmentCard from '../components/AssignmentCard'
import ConfirmSubmissionModal from '../components/ConfirmSubmissionModal'
import ProgressBar from '../components/ProgressBar'
import Loading from '../components/Loading'
import Alert from '../components/Alert'

export default function StudentDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)

  const load = useCallback(() => {
    api.get('/assignments/mine').then(setData).catch((e) => setError(e.message))
  }, [])

  useEffect(load, [load])

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />

  const list = data.assignments
  const done = list.reduce((n, a) => n + a.confirmedCount, 0)
  const total = list.reduce((n, a) => n + a.totalMembers, 0)
  const mine = list.filter((a) => a.confirmed).length

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Assignments</h1>

      {!data.hasGroup && (
        <Alert type="info">
          You are not in a group yet. <Link to="/group" className="font-semibold underline">Create a group</Link> to
          confirm your submissions.
        </Alert>
      )}

      {data.hasGroup && list.length > 0 && (
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm font-medium">Your group overall</p>
            <ProgressBar done={done} total={total} />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">Submitted by you</p>
            <ProgressBar done={mine} total={list.length} />
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <p className="py-10 text-center text-slate-500">No assignments posted for you yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((a) => (
            <AssignmentCard key={a.id} a={a} hasGroup={data.hasGroup} onConfirm={setSelected} />
          ))}
        </div>
      )}

      {selected && (
        <ConfirmSubmissionModal
          assignment={selected}
          onClose={() => setSelected(null)}
          onDone={() => {
            setSelected(null)
            load()
          }}
        />
      )}
    </div>
  )
}
