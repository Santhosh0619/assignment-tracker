import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import StatCard from '../components/StatCard'
import BarChart from '../components/BarChart'
import DonutChart from '../components/DonutChart'
import Badge from '../components/Badge'
import Loading from '../components/Loading'
import Alert from '../components/Alert'
import { formatDate, isOverdue, percent } from '../utils/format'

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [assignments, setAssignments] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    Promise.all([api.get('/admin/analytics'), api.get('/assignments')])
      .then(([a, b]) => {
        setStats(a)
        setAssignments(b.assignments)
      })
      .catch((e) => setError(e.message))
  }, [])

  useEffect(load, [load])

  async function remove(a) {
    if (!window.confirm(`Delete "${a.title}"? Confirmations for it will be lost.`)) return
    try {
      await api.del(`/assignments/${a.id}`)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  if (error) return <Alert>{error}</Alert>
  if (!stats || !assignments) return <Loading />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Professor dashboard</h1>
        <Link
          to="/admin/assignments/new"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + New assignment
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Students" value={stats.totalStudents} />
        <StatCard label="Groups" value={stats.totalGroups} />
        <StatCard label="Assignments" value={stats.totalAssignments} />
        <StatCard
          label="Confirmations"
          value={`${stats.totalConfirmed}/${stats.totalExpected}`}
          hint="students who confirmed"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Overall completion</h2>
          <DonutChart done={stats.totalConfirmed} total={stats.totalExpected} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Completion by assignment</h2>
          <BarChart
            rows={stats.assignments.map((a) => ({ key: a.id, label: a.title, done: a.done, total: a.total }))}
            empty="No assignments yet."
          />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold">Group performance</h2>
          <BarChart
            rows={stats.groups.map((g) => ({ key: g.id, label: g.name, done: g.done, total: g.total }))}
            empty="No groups yet."
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-100 px-5 py-3 font-semibold">All assignments</h2>
        {assignments.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">You haven't posted any assignment yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-2">Title</th>
                  <th className="px-5 py-2">Due</th>
                  <th className="px-5 py-2">Assigned to</th>
                  <th className="px-5 py-2">Confirmed</th>
                  <th className="px-5 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-medium">{a.title}</td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {formatDate(a.dueDate)}{' '}
                      {isOverdue(a.dueDate) && <Badge color="red">Past due</Badge>}
                    </td>
                    <td className="px-5 py-3">
                      {a.assignToAll ? 'All groups' : `${a.groupIds.length} group(s)`}
                    </td>
                    <td className="px-5 py-3">
                      {a.done}/{a.total} ({percent(a.done, a.total)}%)
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Link to={`/admin/assignments/${a.id}/tracking`} className="text-indigo-600 hover:underline">
                        Track
                      </Link>
                      <Link to={`/admin/assignments/${a.id}/edit`} className="ml-3 text-slate-600 hover:underline">
                        Edit
                      </Link>
                      <button onClick={() => remove(a)} className="ml-3 text-red-600 hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
