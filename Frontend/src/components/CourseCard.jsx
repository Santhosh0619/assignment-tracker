import { Link } from 'react-router-dom'
import Badge from './Badge'
import ProgressBar from './ProgressBar'

// one card of the course grid, used by both dashboards
export default function CourseCard({ course, to, role, index = 0 }) {
  const isProf = role === 'professor'
  return (
    <Link
      to={to}
      style={{ animationDelay: `${index * 70}ms` }}
      className="group animate-fade-up block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg"
    >
      <div className="flex items-start justify-between gap-2">
        <Badge color="indigo">{course.code}</Badge>
        {course.overdue > 0 && <Badge color="red">{course.overdue} overdue</Badge>}
      </div>
      <h3 className="mt-3 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">{course.title}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-slate-500">{course.description || 'No description yet.'}</p>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        {isProf ? (
          <>
            <span>👥 {course.students} {course.students === 1 ? "student" : "students"}</span>
            <span>📝 {course.assignments} {course.assignments === 1 ? "assignment" : "assignments"}</span>
          </>
        ) : (
          <>
            <span>🎓 {course.professorName}</span>
            <span>📝 {course.assignments} {course.assignments === 1 ? "assignment" : "assignments"}</span>
          </>
        )}
      </div>

      <div className="mt-4">
        <ProgressBar done={course.done} total={course.total} />
      </div>
      <p className="mt-3 text-sm font-medium text-indigo-600 opacity-0 transition group-hover:opacity-100">
        {isProf ? 'Manage course →' : 'Open assignments →'}
      </p>
    </Link>
  )
}
