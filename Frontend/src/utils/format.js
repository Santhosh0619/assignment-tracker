export function formatDate(d) {
  return new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function timeLeft(d) {
  const ms = new Date(d).getTime() - Date.now()
  const days = Math.floor(Math.abs(ms) / 864e5)
  const hours = Math.floor((Math.abs(ms) % 864e5) / 36e5)
  const text = days > 0 ? `${days}d ${hours}h` : `${hours}h`
  return ms < 0 ? `${text} ago` : `${text} left`
}

export function percent(done, total) {
  return total ? Math.round((done / total) * 100) : 0
}
