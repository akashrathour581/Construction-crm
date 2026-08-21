/** Small, dependency-free helpers shared across features. */

export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined
}

/** Sum a numeric field across a collection, ignoring nullish values. */
export function sumBy<T>(items: T[], select: (item: T) => number | null | undefined): number {
  return items.reduce<number>((total, item) => total + (select(item) ?? 0), 0)
}

export function groupBy<T, K extends string>(items: T[], select: (item: T) => K): Record<K, T[]> {
  return items.reduce<Record<string, T[]>>((groups, item) => {
    const key = select(item)
    ;(groups[key] ??= []).push(item)
    return groups
  }, {}) as Record<K, T[]>
}

export function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length)
}

/** Stable, dependency-free id generator for optimistic client-side records. */
export function createId(prefix = 'tmp'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

/** Case-insensitive substring match used by the mock search and client-side filters. */
export function matches(haystack: unknown, needle: string): boolean {
  if (!needle) return true
  return String(haystack ?? '')
    .toLowerCase()
    .includes(needle.toLowerCase())
}

/** Comparator that sorts by a field, tolerating strings, numbers, dates and nullish. */
export function compareBy<T>(select: (item: T) => unknown, direction: 'asc' | 'desc' = 'asc') {
  const factor = direction === 'asc' ? 1 : -1
  return (a: T, b: T): number => {
    const left = select(a)
    const right = select(b)
    if (left === right) return 0
    if (left === null || left === undefined) return 1
    if (right === null || right === undefined) return -1
    if (typeof left === 'number' && typeof right === 'number') return (left - right) * factor
    return String(left).localeCompare(String(right), 'en', { numeric: true }) * factor
  }
}
