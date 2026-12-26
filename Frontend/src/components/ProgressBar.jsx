import { useEffect, useState } from 'react'

// the bar grows from 0 when it appears and whenever the numbers change
export default function ProgressBar({ done, total, label = true, size = 'md' }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setShown(pct), 80)
    return () => clearTimeout(t)
  }, [pct])

  const color = pct === 100 ? 'bg-green-500' : pct >= 50 ? 'bg-indigo-500' : 'bg-amber-500'
  return (
    <div>
      <div
        className={`w-full overflow-hidden rounded-full bg-slate-200 ${size === 'sm' ? 'h-1.5' : 'h-2.5'}`}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={`h-full rounded-full transition-all duration-700 ease-out ${color}`} style={{ width: `${shown}%` }} />
      </div>
      {label && (
        <p className="mt-1 text-xs text-slate-500">
          {done} of {total} done ({pct}%)
        </p>
      )}
    </div>
  )
}
