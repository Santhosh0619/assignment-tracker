import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from './Toast'
import Badge from './Badge'
import Button from './Button'
import Alert from './Alert'

const inputClass =
  'flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

// my group inside one course: create it, and (as the leader) manage members
export default function GroupPanel({ courseId, onChange }) {
  const { user } = useAuth()
  const toast = useToast()
  const [group, setGroup] = useState(undefined)
  const [name, setName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/courses/${courseId}/group`).then((d) => setGroup(d.group)).catch((e) => setError(e.message))
  }, [courseId])

  async function run(key, fn, okMsg) {
    setBusy(key)
    setError('')
    try {
      const d = await fn()
      setGroup(d.group)
      toast(okMsg)
      onChange && onChange()
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      setBusy('')
    }
  }

  const create = async (e) => {
    e.preventDefault()
    await run('create', () => api.post(`/courses/${courseId}/groups`, { name }), 'Group created, you are the leader')
  }
  const add = async (e) => {
    e.preventDefault()
    if (await run('add', () => api.post(`/groups/${group.id}/members`, { identifier }), 'Member added')) setIdentifier('')
  }
  const remove = (m) =>
    run('rm' + m.id, () => api.del(`/groups/${group.id}/members/${m.id}`), `${m.name} removed`)

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="font-semibold text-slate-900">My group in this course</h3>
      <div className="mt-2"><Alert>{error}</Alert></div>

      {group === undefined ? (
        <div className="skeleton mt-3 h-24" />
      ) : !group ? (
        <form onSubmit={create} className="mt-3">
          <p className="mb-3 text-sm text-slate-500">
            Group assignments need a group. Create one and you become its leader, then add classmates.
          </p>
          <div className="flex gap-2">
            <input className={inputClass} placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
            <Button loading={busy === 'create'}>Create</Button>
          </div>
        </form>
      ) : (
        <div className="animate-fade-up">
          <p className="mt-1 text-lg font-bold text-indigo-700">{group.name}</p>
          <ul className="mt-2 divide-y divide-slate-100">
            {group.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {m.name} {m.id === user.id && <span className="text-slate-400">(you)</span>}
                  </p>
                  <p className="text-xs text-slate-500">{m.studentCode}</p>
                </div>
                {m.id === group.leaderId ? (
                  <Badge color="violet">👑 Leader</Badge>
                ) : group.isLeader ? (
                  <button onClick={() => remove(m)} disabled={busy === 'rm' + m.id} className="text-xs text-red-600 hover:underline">
                    Remove
                  </button>
                ) : null}
              </li>
            ))}
          </ul>

          {group.isLeader ? (
            <form onSubmit={add} className="mt-3">
              <label className="mb-1 block text-xs font-medium text-slate-600">Add a classmate by email or student ID</label>
              <div className="flex gap-2">
                <input className={inputClass} placeholder="name@email.com or STU0007" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
                <Button loading={busy === 'add'}>Add</Button>
              </div>
            </form>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Only {group.members.find((m) => m.id === group.leaderId)?.name} (leader) can add members or acknowledge group work.</p>
          )}
        </div>
      )}
    </div>
  )
}
