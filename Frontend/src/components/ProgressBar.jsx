import { percent } from '../utils/format'

export default function ProgressBar({ done, total, label = true }) {
  const pct = percent(done, total)
  const color = pct === 100 ? 'bg-green-500' : pct >= 50 ? 'bg-indigo-500' : 'bg-amber-500'
  return (
    <div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      {label && (
        <p className="mt-1 text-xs text-slate-500">
          {done} of {total} confirmed ({pct}%)
        </p>
      )}
    </div>
  )
}
