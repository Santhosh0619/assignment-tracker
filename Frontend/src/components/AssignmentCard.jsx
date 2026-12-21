import Badge from './Badge'
import ProgressBar from './ProgressBar'
import { formatDate, isOverdue } from '../utils/format'

export default function AssignmentCard({ a, hasGroup, onConfirm }) {
  const overdue = isOverdue(a.dueDate)

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-lg font-semibold text-slate-900">{a.title}</h3>
        {a.confirmed ? (
          <Badge color="green">Submitted</Badge>
        ) : overdue ? (
          <Badge color="red">Overdue</Badge>
        ) : (
          <Badge color="amber">Pending</Badge>
        )}
      </div>

      {a.description && <p className="mt-2 text-sm text-slate-600">{a.description}</p>}
      <p className="mt-2 text-xs text-slate-500">Due: {formatDate(a.dueDate)}</p>

      {hasGroup && (
        <div className="mt-4">
          <p className="mb-1 text-xs font-medium text-slate-600">Group progress</p>
          <ProgressBar done={a.confirmedCount} total={a.totalMembers} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {a.members.map((m) => (
              <span
                key={m.id}
                className={`rounded-full px-2 py-0.5 text-xs ${
                  m.confirmed ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {m.confirmed ? '✓ ' : ''}{m.name}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={a.onedriveLink}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50"
        >
          Open OneDrive link
        </a>
        {!a.confirmed && hasGroup && (
          <button
            onClick={() => onConfirm(a)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            I have submitted
          </button>
        )}
      </div>
    </div>
  )
}
