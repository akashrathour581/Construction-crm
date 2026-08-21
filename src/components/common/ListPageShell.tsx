import type { ReactNode } from 'react'

import { Card } from '@/components/ui/card'
import type { TableState } from '@/hooks/useTableState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { Page } from '@/types'

import { DataTable } from './DataTable/DataTable'
import { DataTablePagination } from './DataTable/DataTablePagination'
import { DataTableToolbar } from './DataTable/DataTableToolbar'
import type { DataTableColumn } from './DataTable/types'
import { PageHeader } from './PageHeader'

interface ListPageShellProps<T> {
  title: string
  description?: string
  /** Create button and any page-level actions. */
  actions?: ReactNode
  /** Optional KPI row rendered between the header and the table. */
  summary?: ReactNode
  state: TableState
  columns: Array<DataTableColumn<T>>
  page: Page<T> | undefined
  isLoading: boolean
  isFetching?: boolean
  isError: boolean
  error?: unknown
  onRetry?: () => void
  getRowId: (row: T) => string
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  searchPlaceholder?: string
  filters?: ReactNode
  emptyState?: ReactNode
  tableId: string
}

/**
 * Standard layout for a records list: header, optional summary, then one card holding the
 * toolbar, table and pagination. Every list route uses this so they stay visually
 * identical and only differ in columns and filters.
 */
export function ListPageShell<T>({
  title,
  description,
  actions,
  summary,
  state,
  columns,
  page,
  isLoading,
  isFetching,
  isError,
  error,
  onRetry,
  getRowId,
  onRowClick,
  rowActions,
  searchPlaceholder,
  filters,
  emptyState,
  tableId,
}: ListPageShellProps<T>) {
  useDocumentTitle(title)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={title} description={description} actions={actions} />

      {summary}

      <Card className="overflow-hidden">
        <DataTableToolbar
          state={state}
          columns={columns}
          searchPlaceholder={searchPlaceholder}
          filters={filters}
        />
        <DataTable
          tableId={tableId}
          state={state}
          columns={columns}
          rows={page?.results ?? []}
          getRowId={getRowId}
          onRowClick={onRowClick}
          rowActions={rowActions}
          isLoading={isLoading}
          isFetching={isFetching}
          isError={isError}
          error={error}
          onRetry={onRetry}
          emptyState={emptyState}
          caption={`${title} records`}
        />
        <DataTablePagination page={page} state={state} />
      </Card>
    </div>
  )
}
