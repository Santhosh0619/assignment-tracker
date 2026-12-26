const colors = {
  green: 'bg-green-100 text-green-700 ring-green-200',
  amber: 'bg-amber-100 text-amber-700 ring-amber-200',
  red: 'bg-red-100 text-red-700 ring-red-200',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  indigo: 'bg-indigo-100 text-indigo-700 ring-indigo-200',
  violet: 'bg-violet-100 text-violet-700 ring-violet-200',
}

export default function Badge({ color = 'slate', children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${colors[color]} ${className}`}>
      {children}
    </span>
  )
}

const statusMap = {
  acknowledged: ['green', '✓ Acknowledged'],
  pending: ['amber', 'Pending'],
  overdue: ['red', 'Overdue'],
}

export function StatusBadge({ status }) {
  const [color, label] = statusMap[status] || ['slate', status]
  return <Badge color={color}>{label}</Badge>
}

export function TypeBadge({ type }) {
  return type === 'group' ? <Badge color="violet">👥 Group</Badge> : <Badge color="indigo">👤 Individual</Badge>
}
