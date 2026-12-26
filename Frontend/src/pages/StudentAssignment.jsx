import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useToast } from '../components/Toast'
import { StatusBadge, TypeBadge } from '../components/Badge'
import ProgressBar from '../components/ProgressBar'
import AnimatedCheck from '../components/AnimatedCheck'
import Button from '../components/Button'
import Modal from '../components/Modal'
import Alert from '../components/Alert'
import Loading from '../components/Loading'
import { formatDate, timeLeft } from '../utils/format'

export default function StudentAssignment() {
  const { id } = useParams()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [step, setStep] = useState(0) // 0 closed, 1 first question, 2 final confirm
  const [busy, setBusy] = useState(false)
  const [justDone, setJustDone] = useState(false)

  const load = useCallback(() => {
    api.get(`/assignments/${id}`).then(setData).catch((e) => setError(e.message))
  }, [id])
  useEffect(load, [load])

  async function acknowledge() {
    setBusy(true)
    try {
      await api.post(`/assignments/${id}/acknowledge`, { acknowledged: true })
      setStep(0)
      setJustDone(true)
      toast(data.assignment.submissionType === 'group' ? 'Acknowledged for your whole group' : 'Submission acknowledged')
      load()
    } catch (e) {
      toast(e.message, 'error')
      setStep(0)
    } finally {
      setBusy(false)
    }
  }

  if (error) return <Alert>{error}</Alert>
  if (!data) return <Loading />

  const { assignment: a, course } = data
  const isGroup = a.submissionType === 'group'
  const done = a.status === 'acknowledged'
  const members = a.members || []

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to={`/student/courses/${course.id}`} className="text-sm text-indigo-600 hover:underline">← {course.code} · {course.title}</Link>

      <div className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={a.submissionType} />
          <StatusBadge status={a.status} />
        </div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{a.title}</h1>
        <p className="mt-3 whitespace-pre-line text-slate-600">{a.description || 'No description.'}</p>

        <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Deadline</p>
            <p className="font-medium">{formatDate(a.dueDate)}</p>
            <p className={`text-xs ${a.status === 'overdue' ? 'text-red-600' : 'text-slate-500'}`}>{timeLeft(a.dueDate)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Submission type</p>
            <p className="font-medium">{isGroup ? 'Group (leader acknowledges)' : 'Individual'}</p>
          </div>
        </div>

        <a href={a.onedriveLink} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded-xl border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50">
          ☁ Open OneDrive upload link
        </a>
      </div>

      <div className={`animate-fade-up rounded-2xl border p-6 shadow-sm transition-colors duration-500 ${done ? 'border-green-200 bg-green-50' : 'border-slate-200 bg-white'}`}>
        <h2 className="font-semibold text-slate-900">Submission status</h2>

        {done ? (
          <div className="mt-4 flex items-center gap-4">
            <AnimatedCheck ring={justDone} />
            <div>
              <p className="text-lg font-semibold text-green-800">Acknowledged</p>
              <p className="text-sm text-green-700">
                {isGroup ? `${a.acknowledgedBy} (group leader) acknowledged for ${a.group?.name}` : 'You acknowledged this submission'} on {formatDate(a.acknowledgedAt)}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-3">
            <ProgressBar done={0} total={isGroup ? members.length || 1 : 1} label={false} />
            <p className="mt-2 text-sm text-slate-600">
              Upload your work to the OneDrive link, then acknowledge it here.
            </p>
            {a.canAcknowledge ? (
              <Button className="mt-4" onClick={() => setStep(1)}>I have submitted</Button>
            ) : (
              <div className="mt-3"><Alert type="warn">{a.blockedReason}</Alert></div>
            )}
          </div>
        )}

        {isGroup && a.group && (
          <div className="mt-5 border-t border-slate-200/70 pt-4">
            <p className="mb-2 text-sm font-medium text-slate-700">Group: {a.group.name}</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {members.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200">
                  <span>{m.name} {m.leader && <span title="Group leader">👑</span>}</span>
                  {done ? (
                    <span className="animate-pop text-green-600">✓</span>
                  ) : (
                    <span className="text-xs text-slate-400">waiting</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {step > 0 && (
        <Modal title={step === 1 ? 'Did you submit your work?' : 'Are you sure?'} onClose={() => !busy && setStep(0)}>
          {step === 1 ? (
            <>
              <p className="text-sm text-slate-600">Have you uploaded your work for <b>{a.title}</b> to the OneDrive link?</p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setStep(0)}>Not yet</Button>
                <Button onClick={() => setStep(2)}>Yes, I have submitted</Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">
                {isGroup ? <>This marks the work as submitted for <b>every member of {a.group.name}</b>.</> : <>This marks <b>{a.title}</b> as submitted by you.</>} It can't be undone.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="outline" disabled={busy} onClick={() => setStep(1)}>Back</Button>
                <Button variant="success" loading={busy} onClick={acknowledge}>Confirm acknowledgment</Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
