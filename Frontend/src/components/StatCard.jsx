export default function StatCard({ label, value, hint, tone = 'indigo' }) {
  const tones = {
    indigo: 'from-indigo-500 to-violet-500',
    green: 'from-green-500 to-emerald-500',
    amber: 'from-amber-500 to-orange-500',
    red: 'from-red-500 to-rose-500',
  }
  return (
    <div className="animate-fade-up rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className={`mb-3 h-1.5 w-10 rounded-full bg-gradient-to-r ${tones[tone]}`} />
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-0.5 text-3xl font-bold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}
