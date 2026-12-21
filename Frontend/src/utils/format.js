export function formatDate(d) {
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function isOverdue(d) {
  return new Date(d).getTime() < Date.now()
}

export function percent(done, total) {
  return total ? Math.round((done / total) * 100) : 0
}
