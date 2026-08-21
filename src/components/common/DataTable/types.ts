import type { ReactNode } from 'react'

export interface DataTableColumn<T> {
  /** Stable key — also used to persist column visibility. */
  key: string
  header: string
  /** Backend field name for `?ordering=`. Omit to make the column unsortable. */
  sortKey?: string
  cell: (row: T) => ReactNode
  /** Rendered on the mobile card as the headline. Exactly one column should set this. */
  primary?: boolean
  /** Hidden from the mobile card view (secondary detail). */
  hideOnMobile?: boolean
  /** Whether the user may hide this column. Defaults to true. */
  hideable?: boolean
  align?: 'left' | 'right'
  className?: string
  headerClassName?: string
  /** Fixed column width, e.g. `w-32`. */
  width?: string
}

export interface DataTableProps<T> {
  /** Stable id used for column-visibility and page-size preferences. */
  tableId: string
  columns: Array<DataTableColumn<T>>
  rows: T[]
  getRowId: (row: T) => string
  /** Navigating to the record's detail page. Rows become keyboard-activatable when set. */
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  isLoading?: boolean
  isFetching?: boolean
  isError?: boolean
  error?: unknown
  onRetry?: () => void
  emptyState?: ReactNode
  /** Accessible caption describing the table's contents. */
  caption?: string
}
