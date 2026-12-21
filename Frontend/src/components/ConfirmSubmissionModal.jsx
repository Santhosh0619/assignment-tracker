import { useState } from 'react'
import Modal from './Modal'
import Alert from './Alert'
import { api } from '../api/client'

// step 1: "Yes, I have submitted"  ->  step 2: final confirm
export default function ConfirmSubmissionModal({ assignment, onClose, onDone }) {
  const [step, setStep] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setBusy(true)
    setError('')
    try {
      await api.post(`/assignments/${assignment.id}/confirm`, { confirmed: true })
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={step === 1 ? 'Did you submit your work?' : 'Are you sure?'} onClose={onClose}>
      {step === 1 ? (
        <>
          <p className="text-sm text-slate-600">
            Have you uploaded your work for <b>{assignment.title}</b> to the OneDrive link?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Not yet
            </button>
            <button
              onClick={() => setStep(2)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Yes, I have submitted
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            This marks <b>{assignment.title}</b> as submitted by you. You can't undo this later.
          </p>
          <div className="mt-3"><Alert>{error}</Alert></div>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setStep(1)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">
              Back
            </button>
            <button
              onClick={confirm}
              disabled={busy}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Confirm submission'}
            </button>
          </div>
        </>
      )}
    </Modal>
  )
}
