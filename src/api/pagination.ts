import type { DrfPaginated, ListParams, Page } from '@/types'

import { toSnakeCase } from './transform'

export const DEFAULT_PAGE_SIZE = 25

/**
 * `?ordering=` carries a *field name* as its value, so unlike every other parameter it
 * needs converting too: the UI sorts by `occurredAt`, DRF orders by `occurred_at`.
 * The leading `-` (descending) is preserved.
 */
function toOrderingParam(ordering: string | undefined): string | undefined {
  if (!ordering) return undefined
  const descending = ordering.startsWith('-')
  const field = descending ? ordering.slice(1) : ordering
  return `${descending ? '-' : ''}${toSnakeCase(field)}`
}

/**
 * Flattens a `ListParams` object into the query string DRF expects:
 * `?page=2&page_size=25&search=acme&ordering=-created_at&status=Active`.
 *
 * Keys are converted to snake_case by the axios request interceptor, so filters can be
 * written in camelCase at the call site (`{ projectId }` → `?project_id=`).
 */
export function buildListQuery(params: ListParams = {}): Record<string, unknown> {
  const { page, pageSize, search, ordering, filters } = params
  const query: Record<string, unknown> = {
    page: page && page > 1 ? page : undefined,
    pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
    search: search?.trim() || undefined,
    ordering: toOrderingParam(ordering),
  }

  for (const [key, value] of Object.entries(filters ?? {})) {
    if (value === undefined || value === '' || value === null) continue
    if (Array.isArray(value)) {
      if (value.length > 0) query[key] = value.join(',')
      continue
    }
    query[key] = value
  }

  return query
}

function isDrfPage<T>(value: unknown): value is DrfPaginated<T> {
  return typeof value === 'object' && value !== null && 'results' in value && 'count' in value
}

/**
 * Normalises whatever a list endpoint returns into a `Page<T>`. Handles DRF pagination
 * and bare arrays (some viewsets disable pagination), so the UI only knows one shape.
 */
export function toPage<T>(data: DrfPaginated<T> | T[], params: ListParams = {}): Page<T> {
  const page = params.page ?? 1
  const pageSize = params.pageSize ?? DEFAULT_PAGE_SIZE

  if (Array.isArray(data)) {
    return {
      results: data,
      count: data.length,
      page: 1,
      pageSize: data.length || pageSize,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    }
  }

  if (!isDrfPage<T>(data)) {
    return {
      results: [],
      count: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    }
  }

  const totalPages = Math.max(1, Math.ceil(data.count / pageSize))
  return {
    results: data.results,
    count: data.count,
    page,
    pageSize,
    totalPages,
    hasNext: Boolean(data.next) || page < totalPages,
    hasPrevious: Boolean(data.previous) || page > 1,
  }
}

/** An empty page, used as `placeholderData` so tables can render their chrome. */
export function emptyPage<T>(pageSize = DEFAULT_PAGE_SIZE): Page<T> {
  return {
    results: [],
    count: 0,
    page: 1,
    pageSize,
    totalPages: 1,
    hasNext: false,
    hasPrevious: false,
  }
}
