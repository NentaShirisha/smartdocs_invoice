export function formatMoney(value: string | null, currency = 'INR'): string {
  if (value === null || value === '') return '—'
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(value))
  } catch {
    return `${currency} ${value}`
  }
}

export function formatDate(value: string | null): string {
  if (!value) return '—'
  // Date-only strings are parsed as local time so the day does not shift.
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
