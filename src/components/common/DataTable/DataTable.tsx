import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import { useMemo, type KeyboardEvent } from 'react'

import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { TableSkeleton } from '@/components/common/Skeletons'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { TableState } from '@/hooks/useTableState'
import { cn } from '@/lib/utils'
import { useAppSelector } from '@/store/hooks'

import type { DataTableColumn, DataTableProps } from './types'

interface Props<T> extends DataTableProps<T> {
  state: TableState
}

/**
 * The one table component in the product.
 *
 * Sorting and pagination are server-driven (the state object carries them into the query),
 * column visibility is a persisted user preference, and below `md` the same columns are
 * re-rendered as stacked cards rather than forcing a horizontal scroll on a phone.
 */
export function DataTable<T>({
  tableId,
  columns,
  rows,
  getRowId,
  onRowClick,
  rowActions,
  state,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
  emptyState,
  caption,
}: Props<T>) {
  const density = useAppSelector((store) => store.preferences.density)

  const visibleColumns = useMemo(
    () => columns.filter((column) => !state.hiddenColumns.includes(column.key)),
    [columns, state.hiddenColumns],
  )

  if (isError) {
    return <ErrorState error={error} onRetry={onRetry} className="m-3" />
  }

  if (isLoading) {
    return <TableSkeleton columns={Math.min(visibleColumns.length || 4, 6)} />
  }

  if (rows.length === 0) {
    return (
      <div className="p-3">
        {emptyState ?? (
          <EmptyState
            title="No records match your filters"
            description="Adjust the search or filters to widen the results."
          />
        )}
      </div>
    )
  }

  const cellPadding = density === 'compact' ? 'py-1.5' : 'py-2.5'

  const handleRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (!onRowClick) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onRowClick(row)
    }
  }

  const sortIndicator = (column: DataTableColumn<T>) => {
    if (!column.sortKey) return null
    if (state.sortField !== column.sortKey) {
      return <ChevronsUpDown className="size-3 opacity-40" aria-hidden="true" />
    }
    return state.sortDirection === 'asc' ? (
      <ArrowUp className="size-3" aria-hidden="true" />
    ) : (
      <ArrowDown className="size-3" aria-hidden="true" />
    )
  }

  const primaryColumn = visibleColumns.find((column) => column.primary) ?? visibleColumns[0]

  return (
    <div
      id={`table-${tableId}`}
      className={cn('relative', isFetching && 'opacity-70 transition-opacity')}
    >
      {/* Desktop: real table semantics for screen readers and keyboard users. */}
      <div className="hidden md:block">
        <Table>
          {caption && <caption className="sr-only">{caption}</caption>}
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {visibleColumns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(column.width, column.headerClassName)}
                  aria-sort={
                    column.sortKey && state.sortField === column.sortKey
                      ? state.sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                >
                  {column.sortKey ? (
                    <button
                      type="button"
                      onClick={() => state.toggleSort(column.sortKey!)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-sm uppercase transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                        column.align === 'right' && 'flex-row-reverse',
                      )}
                    >
                      {column.header}
                      {sortIndicator(column)}
                    </button>
                  ) : (
                    <span className={cn(column.align === 'right' && 'block text-right')}>
                      {column.header}
                    </span>
                  )}
                </TableHead>
              ))}
              {rowActions && (
                <TableHead className="w-12">
                  <span className="sr-only">Row actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={getRowId(row)}
                tabIndex={onRowClick ? 0 : undefined}
                role={onRowClick ? 'button' : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={(event) => handleRowKeyDown(event, row)}
                className={cn(
                  onRowClick && 'cursor-pointer focus-visible:bg-muted focus-visible:outline-none',
                )}
              >
                {visibleColumns.map((column) => (
                  <TableCell
                    key={column.key}
                    className={cn(cellPadding, column.align === 'right' && 'text-right', column.className)}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
                {rowActions && (
                  <TableCell
                    className={cn(cellPadding, 'text-right')}
                    // Actions must not trigger the row's own navigation.
                    onClick={(event) => event.stopPropagation()}
                  >
                    {rowActions(row)}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile: the same data as stacked cards — no horizontal scrolling on a phone. */}
      <ul className="flex flex-col md:hidden">
        {rows.map((row) => (
          <li key={getRowId(row)} className="border-b border-border last:border-b-0">
            <div
              role={onRowClick ? 'button' : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onKeyDown={(event) => {
                if (!onRowClick) return
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  onRowClick(row)
                }
              }}
              className={cn('flex flex-col gap-2 p-3', onRowClick && 'cursor-pointer active:bg-muted')}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 text-sm font-medium">{primaryColumn?.cell(row)}</div>
                {rowActions && (
                  <div onClick={(event) => event.stopPropagation()}>{rowActions(row)}</div>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {visibleColumns
                  .filter((column) => column !== primaryColumn && !column.hideOnMobile)
                  .slice(0, 6)
                  .map((column) => (
                    <div key={column.key} className="min-w-0">
                      <dt className="text-[11px] text-muted-foreground">{column.header}</dt>
                      <dd className="truncate text-xs">{column.cell(row)}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          </li>
        ))}
      </ul>
      {/* Announce background refreshes without stealing focus. */}
      <span className="sr-only" role="status">
        {isFetching ? 'Updating results' : ''}
      </span>
    </div>
  )
}
