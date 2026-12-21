import { percent } from '../utils/format'

// simple horizontal bars, one row per item {label, done, total}
export default function BarChart({ rows, empty = 'Nothing to show yet.' }) {
  if (!rows.length) return <p className="py-4 text-sm text-slate-500">{empty}</p>

  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const pct = percent(r.done, r.total)
        return (
          <li key={r.key}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              <span className="truncate font-medium text-slate-700">{r.label}</span>
              <span className="shrink-0 text-slate-500">
                {r.done}/{r.total} · {pct}%
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${pct === 100 ? 'bg-green-500' : 'bg-indigo-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
