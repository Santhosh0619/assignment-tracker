import Spinner from './Spinner'

export default function Loading({ text = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-20 text-slate-500">
      <Spinner className="h-5 w-5 text-indigo-500" />
      {text}
    </div>
  )
}

// grey placeholder cards shown while a grid is loading
export function CardSkeletons({ count = 3 }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton h-44" />
      ))}
    </div>
  )
}
