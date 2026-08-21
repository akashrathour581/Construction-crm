/**
 * Case translation between the Django REST Framework contract (snake_case) and the
 * frontend (camelCase).
 *
 * Doing this once in the axios interceptors keeps every component, type and Zod schema
 * in idiomatic JS casing, and means a serializer field rename is the only thing that has
 * to change when the backend evolves.
 */

const SNAKE_BOUNDARY = /_([a-z0-9])/g
const CAMEL_BOUNDARY = /([a-z0-9])([A-Z])/g

/** Values that must be passed through untouched rather than walked as plain objects. */
function isTransformable(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false
  if (Array.isArray(value)) return false
  if (value instanceof Date) return false
  if (typeof File !== 'undefined' && value instanceof File) return false
  if (typeof Blob !== 'undefined' && value instanceof Blob) return false
  if (typeof FormData !== 'undefined' && value instanceof FormData) return false
  if (typeof URLSearchParams !== 'undefined' && value instanceof URLSearchParams) return false
  return true
}

export function toCamelCase(key: string): string {
  return key.replace(SNAKE_BOUNDARY, (_match, char: string) => char.toUpperCase())
}

export function toSnakeCase(key: string): string {
  return key.replace(CAMEL_BOUNDARY, '$1_$2').toLowerCase()
}

/**
 * Django primary keys may be integers; the client models every id as a string.
 * Deliberately narrow so ordinary words ending in "id" (`valid`, `bid`, `hybrid`) are
 * never treated as foreign keys.
 */
function isIdKey(key: string): boolean {
  return key === 'id' || key.endsWith('_id') || /[a-z0-9]Id$/.test(key)
}

function walk(value: unknown, mapKey: (key: string) => string, coerceIds: boolean): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => walk(item, mapKey, coerceIds))
  }

  if (!isTransformable(value)) return value

  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    const nextKey = mapKey(key)
    const nextValue = walk(child, mapKey, coerceIds)
    result[nextKey] =
      coerceIds && typeof nextValue === 'number' && isIdKey(key) ? String(nextValue) : nextValue
  }
  return result
}

/** snake_case → camelCase, coercing numeric ids to strings. Used on responses. */
export function camelizeKeys<T>(value: unknown): T {
  return walk(value, toCamelCase, true) as T
}

/** camelCase → snake_case. Used on request bodies and query params. */
export function decamelizeKeys<T>(value: T): unknown {
  return walk(value, toSnakeCase, false)
}
