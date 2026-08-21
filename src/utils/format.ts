const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const compactCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

const numberFormatter = new Intl.NumberFormat('en-US')

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
})

const dayHeadingFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

const DAY_MS = 86_400_000

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatCurrency(value: number | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback
  return currencyFormatter.format(value)
}

/** `$1.2M` — for KPI tiles and chart labels where space is tight. */
export function formatCompactCurrency(value: number | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback
  return compactCurrencyFormatter.format(value)
}

export function formatNumber(value: number | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback
  return numberFormatter.format(value)
}

export function formatPercent(value: number | null | undefined, fallback = '—'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return fallback
  return `${Math.round(value)}%`
}

export function formatDate(value: string | Date | null | undefined, fallback = '—'): string {
  const date = toDate(value)
  return date ? dateFormatter.format(date) : fallback
}

export function formatLongDate(value: string | Date | null | undefined, fallback = '—'): string {
  const date = toDate(value)
  return date ? longDateFormatter.format(date) : fallback
}

export function formatTime(value: string | Date | null | undefined, fallback = '—'): string {
  const date = toDate(value)
  return date ? timeFormatter.format(date) : fallback
}

export function formatDateTime(value: string | Date | null | undefined, fallback = '—'): string {
  const date = toDate(value)
  return date ? `${dateFormatter.format(date)}, ${timeFormatter.format(date)}` : fallback
}

/** Sticky heading text for a timeline day group. */
export function formatDayHeading(value: string | Date): string {
  const date = toDate(value)
  if (!date) return 'Unknown date'
  const days = daysBetween(new Date(), date)
  if (days === 0) return 'Today'
  if (days === -1) return 'Yesterday'
  if (days === 1) return 'Tomorrow'
  return dayHeadingFormatter.format(date)
}

/** Whole calendar days from `from` to `to` (negative when `to` is in the past). */
export function daysBetween(from: string | Date, to: string | Date): number {
  const a = toDate(from)
  const b = toDate(to)
  if (!a || !b) return 0
  const startA = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()
  const startB = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()
  return Math.round((startB - startA) / DAY_MS)
}

/** `3d ago` / `in 2d` — compact relative label for tables and timelines. */
export function formatRelative(value: string | Date | null | undefined, fallback = '—'): string {
  const date = toDate(value)
  if (!date) return fallback
  const days = daysBetween(new Date(), date)
  if (days === 0) return 'Today'
  if (days === -1) return 'Yesterday'
  if (days === 1) return 'Tomorrow'
  if (days < 0) {
    const past = Math.abs(days)
    if (past < 30) return `${past}d ago`
    if (past < 365) return `${Math.round(past / 30)}mo ago`
    return `${Math.round(past / 365)}y ago`
  }
  if (days < 30) return `in ${days}d`
  if (days < 365) return `in ${Math.round(days / 30)}mo`
  return `in ${Math.round(days / 365)}y`
}

export function formatDuration(minutes: number | null | undefined): string | null {
  if (!minutes) return null
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function initials(name: string | null | undefined): string {
  if (!name) return '—'
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/** `2026-03-14` — the value shape used by `<input type="date">`. */
export function toDateInputValue(value: string | Date | null | undefined): string {
  const date = toDate(value)
  if (!date) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

/** `2026-03-14T09:30` — the value shape used by `<input type="datetime-local">`. */
export function toDateTimeInputValue(value: string | Date | null | undefined): string {
  const date = toDate(value)
  if (!date) return ''
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

/** Turn a date/datetime input value back into an ISO string for the API. */
export function fromInputValue(value: string): string {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

export function truncate(value: string, max = 80): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}
