import { useEffect, useState } from 'react'

// completion circle that fills up when it appears
export default function DonutChart({ done, total, label = 'completed' }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setShown(pct), 100)
    return () => clearTimeout(t)
  }, [pct])
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <div className="relative mx-auto h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="12" />
        <circle
          cx="60" cy="60" r={r} fill="none" stroke="#4f46e5" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (c * shown) / 100}
          style={{ transition: 'stroke-dashoffset 0.9s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold">{pct}%</span>
        <span className="text-xs text-slate-500">{label}</span>
      </div>
    </div>
  )
}
