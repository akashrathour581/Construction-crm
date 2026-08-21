import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { setPageSize as setPageSizeAction, toggleColumn } from '@/store/slices/preferencesSlice'
import { useAppDispatch, useTablePreference } from '@/store/hooks'
import type { ListParams, SortDirection } from '@/types'

import { useDebouncedValue } from './useDebouncedValue'

export interface UseTableStateOptions {
  /** Stable id used to persist column visibility and page size. */
  tableId: string
  defaultOrdering?: string
  /** Filter keys this table understands; anything else in the URL is ignored. */
  filterKeys?: string[]
}

export interface TableState {
  /** Ready to hand to a service `list()` call. */
  params: ListParams
  searchInput: string
  setSearchInput: (value: string) => void
  page: number
  setPage: (page: number) => void
  pageSize: number
  setPageSize: (size: number) => void
  ordering: string
  sortField: string
  sortDirection: SortDirection
  toggleSort: (field: string) => void
  filters: Record<string, string>
  setFilter: (key: string, value: string | undefined) => void
  resetFilters: () => void
  activeFilterCount: number
  hiddenColumns: string[]
  toggleColumnVisibility: (columnKey: string) => void
}

/**
 * Table state, stored in the URL.
 *
 * Search, page, sort and filters live in the query string so a filtered view can be
 * bookmarked, shared with a colleague and survives a browser refresh. Column visibility
 * and page size are personal preferences, so they live in Redux/localStorage instead.
 */
export function useTableState({
  tableId,
  defaultOrdering = '',
  filterKeys = [],
}: UseTableStateOptions): TableState {
  const [searchParams, setSearchParams] = useSearchParams()
  const dispatch = useAppDispatch()
  const preference = useTablePreference(tableId)

  const urlSearch = searchParams.get('q') ?? ''
  const [searchInput, setSearchInput] = useState(urlSearch)
  const debouncedSearch = useDebouncedValue(searchInput, 350)

  const page = Math.max(1, Number(searchParams.get('page') ?? 1))
  const ordering = searchParams.get('sort') ?? defaultOrdering

  // Callers usually pass an inline array literal, which would be a new reference every
  // render. Collapsing it to a string gives the memos a stable dependency.
  const filterKeysKey = filterKeys.join('|')
  const stableFilterKeys = useMemo(
    () => (filterKeysKey ? filterKeysKey.split('|') : []),
    [filterKeysKey],
  )

  const filters = useMemo(() => {
    const result: Record<string, string> = {}
    for (const key of stableFilterKeys) {
      const value = searchParams.get(key)
      if (value) result[key] = value
    }
    return result
  }, [searchParams, stableFilterKeys])

  const updateParams = useCallback(
    (mutate: (next: URLSearchParams) => void, { resetPage = true } = {}) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)
          mutate(next)
          if (resetPage) next.delete('page')
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  // Push the debounced search term into the URL once typing settles.
  useEffect(() => {
    if (debouncedSearch === urlSearch) return
    updateParams((next) => {
      if (debouncedSearch) next.set('q', debouncedSearch)
      else next.delete('q')
    })
  }, [debouncedSearch, urlSearch, updateParams])

  // Keep the input in step when the URL changes from elsewhere (back button, reset).
  useEffect(() => {
    setSearchInput((current) => (current === urlSearch ? current : urlSearch))
  }, [urlSearch])

  const setPage = useCallback(
    (nextPage: number) => {
      updateParams(
        (next) => {
          if (nextPage > 1) next.set('page', String(nextPage))
          else next.delete('page')
        },
        { resetPage: false },
      )
    },
    [updateParams],
  )

  const toggleSort = useCallback(
    (field: string) => {
      updateParams((next) => {
        const current = next.get('sort') ?? defaultOrdering
        // Ascending → descending → back to the table default.
        if (current === field) next.set('sort', `-${field}`)
        else if (current === `-${field}`) next.delete('sort')
        else next.set('sort', field)
      })
    },
    [updateParams, defaultOrdering],
  )

  const setFilter = useCallback(
    (key: string, value: string | undefined) => {
      updateParams((next) => {
        if (value) next.set(key, value)
        else next.delete(key)
      })
    },
    [updateParams],
  )

  const resetFilters = useCallback(() => {
    updateParams((next) => {
      stableFilterKeys.forEach((key) => next.delete(key))
      next.delete('q')
    })
    setSearchInput('')
  }, [updateParams, stableFilterKeys])

  const toggleColumnVisibility = useCallback(
    (columnKey: string) => dispatch(toggleColumn({ tableId, columnKey })),
    [dispatch, tableId],
  )

  const setPageSize = useCallback(
    (size: number) => {
      dispatch(setPageSizeAction({ tableId, pageSize: size }))
      setPage(1)
    },
    [dispatch, tableId, setPage],
  )

  const params = useMemo<ListParams>(
    () => ({
      page,
      pageSize: preference.pageSize,
      search: debouncedSearch || undefined,
      ordering: ordering || undefined,
      filters,
    }),
    [page, preference.pageSize, debouncedSearch, ordering, filters],
  )

  return {
    params,
    searchInput,
    setSearchInput,
    page,
    setPage,
    pageSize: preference.pageSize,
    setPageSize,
    ordering,
    sortField: ordering.replace(/^-/, ''),
    sortDirection: ordering.startsWith('-') ? 'desc' : 'asc',
    toggleSort,
    filters,
    setFilter,
    resetFilters,
    activeFilterCount: Object.keys(filters).length + (debouncedSearch ? 1 : 0),
    hiddenColumns: preference.hiddenColumns,
    toggleColumnVisibility,
  }
}
