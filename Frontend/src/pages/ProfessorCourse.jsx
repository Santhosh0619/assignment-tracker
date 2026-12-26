import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { TypeBadge } from '../components/Badge'
import Badge from '../components/Badge'
import ProgressBar from '../components/ProgressBar'
import Modal from '../components/Modal'
import Button from '../components/Button'
import Alert from '../components/Alert'
import Loading from '../components/Loading'
import { formatDate } from '../utils/format'

const inputClass =
  'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

function toLocalInput(iso) {
  const d = new Date(iso)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

const empty = { title: '', description: '', dueDate: '', onedriveLink: '', submissionType: 'individual' }

export default function ProfessorCourse() {
  const { id } = useParams()
  const toast = useToast()
  const [course, setCourse] = useState(null)
  const [list, setList] = useState(null)
  const [students, setStudents] = useState([])
  const [tab, setTab] = useState('assignments')
  const [error, setError] = useState('')
  const [form, setForm] = useState(null) // null = closed
  const [editingId, setEditingId] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    Promise.all([api.get(`/courses/${id}`), api.get(`/courses/${id}/assignments`), api.get(`/courses/${id}/students`)])
      .then(([c, a, s]) => {
        setCourse(c.course)
        setList(a.assignments)
        setStudents(s.students)
      })
      .catch((e) => setError(e.message))
  }, [id])
  useEffect(load, [load])

  function openNew() {
    setEditingId(null)
    setForm(empty)
    setFormError('')
  }
  function openEdit(a) {
    setEditingId(a.id)
    setForm({ title: a.title, description: a.description, dueDate: toLocalInput(a.dueDate), onedriveLink: a.onedriveLink, submissionType: a.submissionType })
    setFormError('')
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    setFormError('')
    const payload = { ...form, dueDate: new Date(form.dueDate).toISOString() }
    try {
      if (editingId) await api.put(`/assignments/${editingId}`, payload)
      else await api.post(`/courses/${id}/assignments`, payload)
      toast(editingId ? 'Assignment updated' : 'Assignment created')
      setForm(null)
      load()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(a) {
    if (!window.confirm(`Delete "${a.title}"? Acknowledgments for it will be lost.`)) return
    try {
      await api.del(`/assignments/${a.id}`)
      toast('Assignment deleted')
      load()
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  if (error) return <Alert>{error}</Alert>
  if (!course || !list) return <Loading />

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="space-y-6">
      <Link to="/professor" className="text-sm text-indigo-600 hover:underline">← All courses</Link>
      <div className="animate-fade-up flex flex-wrap items-end justify-between gap-3 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-white shadow-lg">
        <div>
          <p className="text-sm font-medium text-indigo-200">{course.code}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{course.title}</h1>
          <p className="mt-1 text-sm text-indigo-100">{course.students} students enrolled · {list.length} assignments</p>
        </div>
        <Button variant="outline" onClick={openNew}>+ New assignment</Button>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {[['assignments', 'Assignments'], ['students', `Students (${students.length})`]].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition ${tab === k ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'assignments' ? (
        list.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">No assignments yet. Create the first one.</p>
        ) : (
          <div className="space-y-3">
            {list.map((a, i) => (
              <div key={a.id} style={{ animationDelay: `${i * 50}ms` }} className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">{a.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <TypeBadge type={a.submissionType} />
                      <span>Due {formatDate(a.dueDate)}</span>
                      {a.overdue > 0 && <Badge color="red">{a.overdue} overdue</Badge>}
                    </div>
                  </div>
                  <div className="flex gap-3 text-sm">
                    <Link to={`/professor/assignments/${a.id}`} className="font-medium text-indigo-600 hover:underline">Track</Link>
                    <button onClick={() => openEdit(a)} className="text-slate-600 hover:underline">Edit</button>
                    <button onClick={() => remove(a)} className="text-red-600 hover:underline">Delete</button>
                  </div>
                </div>
                <div className="mt-3 max-w-md"><ProgressBar done={a.done} total={a.total} /></div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">Student</th><th className="px-4 py-2">ID</th><th className="px-4 py-2">Email</th><th className="px-4 py-2">Group</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 font-medium">{s.name}</td>
                  <td className="px-4 py-2.5 text-slate-500">{s.studentCode}</td>
                  <td className="px-4 py-2.5 text-slate-500">{s.email}</td>
                  <td className="px-4 py-2.5">{s.groupName ? <>{s.groupName} {s.isLeader && '👑'}</> : <span className="text-slate-400">no group</span>}</td>
                </tr>
              ))}
              {students.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Nobody has enrolled yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <Modal wide title={editingId ? 'Edit assignment' : 'New assignment'} onClose={() => setForm(null)}>
          <form onSubmit={save} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Title</label>
              <input className={inputClass} value={form.title} onChange={set('title')} required />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Description</label>
              <textarea rows={3} className={inputClass} value={form.description} onChange={set('description')} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">Deadline</label>
                <input type="datetime-local" className={inputClass} value={form.dueDate} onChange={set('dueDate')} required />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium">OneDrive link</label>
                <input type="url" className={inputClass} placeholder="https://onedrive.live.com/..." value={form.onedriveLink} onChange={set('onedriveLink')} required />
              </div>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Submission type</p>
              <div className="grid grid-cols-2 gap-3">
                {[['individual', '👤 Individual', 'Every student acknowledges'], ['group', '👥 Group', 'Only the group leader acknowledges']].map(([v, t, d]) => (
                  <button type="button" key={v} onClick={() => setForm({ ...form, submissionType: v })}
                    className={`rounded-xl border p-3 text-left transition ${form.submissionType === v ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100' : 'border-slate-300 hover:bg-slate-50'}`}>
                    <p className="text-sm font-semibold">{t}</p>
                    <p className="text-xs text-slate-500">{d}</p>
                  </button>
                ))}
              </div>
            </div>
            <Alert>{formError}</Alert>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>Cancel</Button>
              <Button loading={busy}>{editingId ? 'Save changes' : 'Create assignment'}</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
