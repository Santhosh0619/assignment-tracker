import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Loading from '../components/Loading'
import Alert from '../components/Alert'

const inputClass =
  'flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

export default function MyGroup() {
  const { user } = useAuth()
  const [group, setGroup] = useState(undefined)
  const [name, setName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    api.get('/groups/mine').then((d) => setGroup(d.group)).catch((e) => setError(e.message))
  }, [])

  async function run(fn, successMsg) {
    setError('')
    setMessage('')
    try {
      await fn()
      if (successMsg) setMessage(successMsg)
    } catch (err) {
      setError(err.message)
    }
  }

  const createGroup = (e) => {
    e.preventDefault()
    run(async () => {
      const d = await api.post('/groups', { name })
      setGroup(d.group)
    }, 'Group created')
  }

  const addMember = (e) => {
    e.preventDefault()
    run(async () => {
      const d = await api.post(`/groups/${group.id}/members`, { identifier })
      setGroup(d.group)
      setIdentifier('')
    }, 'Member added')
  }

  const removeMember = (m) =>
    run(async () => {
      const d = await api.del(`/groups/${group.id}/members/${m.id}`)
      setGroup(d.group)
    }, `${m.name} removed`)

  if (group === undefined && !error) return <Loading />

  const isCreator = group && group.createdBy === user.id

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">My group</h1>
      <Alert>{error}</Alert>
      <Alert type="success">{message}</Alert>

      {!group ? (
        <form onSubmit={createGroup} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm text-slate-600">
            You don't have a group yet. Create one, then add your teammates.
          </p>
          <div className="flex gap-2">
            <input
              className={inputClass}
              placeholder="Group name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
              Create group
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold">{group.name}</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {group.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium">
                      {m.name}
                      {m.id === group.createdBy && (
                        <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-xs text-indigo-700">
                          creator
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{m.email} · {m.studentCode}</p>
                  </div>
                  {isCreator && m.id !== user.id && (
                    <button onClick={() => removeMember(m)} className="text-sm text-red-600 hover:underline">
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {isCreator ? (
            <form onSubmit={addMember} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <label className="mb-2 block text-sm font-medium">Add a member by email or student ID</label>
              <div className="flex gap-2">
                <input
                  className={inputClass}
                  placeholder="friend@email.com or STU0012"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
                <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                  Add
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Your own student ID is <b>{user.studentCode}</b>. The student must have signed up already.
              </p>
            </form>
          ) : (
            <p className="text-sm text-slate-500">Only the group creator can add or remove members.</p>
          )}
        </>
      )}
    </div>
  )
}
