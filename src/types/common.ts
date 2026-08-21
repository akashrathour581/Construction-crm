/**
 * Primitives shared by every domain type.
 *
 * Ids are modelled as strings on the client. The axios response transformer
 * (`src/api/transform.ts`) coerces Django's integer primary keys to strings, so the
 * frontend never has to care whether the backend uses `AutoField` or `UUIDField`.
 */
export type ID = string

/** ISO-8601 timestamp, e.g. `2026-03-14T09:30:00Z`. */
export type ISODateString = string

export type SortDirection = 'asc' | 'desc'

/** Raw page shape returned by DRF's `PageNumberPagination`. */
export interface DrfPaginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

/** Normalised page used everywhere in the UI. */
export interface Page<T> {
  results: T[]
  count: number
  page: number
  pageSize: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

/**
 * Query parameters accepted by every list endpoint — the conventions of
 * `django-filter` + DRF's `SearchFilter` / `OrderingFilter`.
 */
export interface ListParams {
  page?: number
  pageSize?: number
  /** Free-text search (`?search=`). */
  search?: string
  /** Field name, prefixed with `-` for descending (`?ordering=`). */
  ordering?: string
  /** Arbitrary field filters, e.g. `{ status: 'Estimating' }`. */
  filters?: Record<string, string | number | boolean | string[] | undefined>
}

/** Normalised error surfaced by the API client, regardless of transport failure mode. */
export interface ApiError {
  /** HTTP status, or 0 for network/timeout failures. */
  status: number
  message: string
  /** DRF field errors: `{ email: ['Enter a valid email address.'] }`. */
  fieldErrors?: Record<string, string[]>
  code?: string
  isNetworkError: boolean
}

export interface SelectOption<T extends string = string> {
  value: T
  label: string
}

/** Semantic tone used by status badges, KPI deltas and timeline markers. */
export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

/** Shared audit fields returned by the backend on every business record. */
export interface Auditable {
  createdAt: ISODateString
  updatedAt: ISODateString
}

/** Compact reference to another record — used for links and denormalised columns. */
export interface RecordRef {
  id: ID
  name: string
}
