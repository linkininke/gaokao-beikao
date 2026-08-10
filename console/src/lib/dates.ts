export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function dueReview(errorDate: string, today: string) {
  const d1 = addDays(errorDate, 1)
  const d3 = addDays(errorDate, 3)
  const d7 = addDays(errorDate, 7)
  return { d1: d1 === today, d3: d3 === today, d7: d7 === today, dates: { d1, d3, d7 } }
}
