import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import Alert from '../components/Alert'
import Loading from '../components/Loading'

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

// datetime-local wants "YYYY-MM-DDTHH:mm" in local time
function toLocalInput(iso) {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function AssignmentForm() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()

  const [form, setForm] = useState({
    title: '',
    description: '',
    dueDate: '',
    onedriveLink: '',
    assignToAll: true,
    groupIds: [],
  })
  const [groups, setGroups] = useState([])
  const [ready, setReady] = useState(!editing)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get('/admin/groups').then((d) => setGroups(d.groups)).catch((e) => setError(e.message))
    if (editing) {
      api
        .get(`/assignments/${id}`)
        .then(({ assignment: a }) => {
          setForm({
            title: a.title,
            description: a.description,
            dueDate: toLocalInput(a.dueDate),
            onedriveLink: a.onedriveLink,
            assignToAll: a.assignToAll,
            groupIds: a.groupIds,
          })
          setReady(true)
        })
        .catch((e) => setError(e.message))
    }
  }, [id, editing])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  function toggleGroup(gid) {
    setForm((f) => ({
      ...f,
      groupIds: f.groupIds.includes(gid) ? f.groupIds.filter((x) => x !== gid) : [...f.groupIds, gid],
    }))
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const payload = { ...form, dueDate: new Date(form.dueDate).toISOString() }
    try {
      if (editing) await api.put(`/assignments/${id}`, payload)
      else await api.post('/assignments', payload)
      navigate('/admin')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (!ready) return error ? <Alert>{error}</Alert> : <Loading />

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold text-slate-900">
        {editing ? 'Edit assignment' : 'New assignment'}
      </h1>
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <label className="mb-1 block text-sm font-medium">Title</label>
          <input className={inputClass} value={form.title} onChange={set('title')} required />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Description</label>
          <textarea rows={4} className={inputClass} value={form.description} onChange={set('description')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Due date</label>
            <input type="datetime-local" className={inputClass} value={form.dueDate} onChange={set('dueDate')} required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">OneDrive link</label>
            <input
              type="url"
              className={inputClass}
              placeholder="https://onedrive.live.com/..."
              value={form.onedriveLink}
              onChange={set('onedriveLink')}
              required
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Assign to</p>
          <label className="mr-5 inline-flex items-center gap-2 text-sm">
            <input type="radio" checked={form.assignToAll} onChange={() => setForm({ ...form, assignToAll: true })} />
            All students
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="radio" checked={!form.assignToAll} onChange={() => setForm({ ...form, assignToAll: false })} />
            Specific groups
          </label>

          {!form.assignToAll && (
            <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-slate-200 p-3">
              {groups.length === 0 ? (
                <p className="text-sm text-slate-500">No groups have been created yet.</p>
              ) : (
                groups.map((g) => (
                  <label key={g.id} className="flex items-center gap-2 py-1 text-sm">
                    <input type="checkbox" checked={form.groupIds.includes(g.id)} onChange={() => toggleGroup(g.id)} />
                    {g.name} <span className="text-slate-400">({g.members} members)</span>
                  </label>
                ))
              )}
            </div>
          )}
        </div>

        <Alert>{error}</Alert>
        <div className="flex gap-2">
          <button
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? 'Saving...' : editing ? 'Save changes' : 'Create assignment'}
          </button>
          <button type="button" onClick={() => navigate('/admin')} className="rounded-lg border border-slate-300 px-5 py-2 text-sm">
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
