import { Search, SlidersHorizontal, X } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import type { TableState } from '@/hooks/useTableState'

import type { DataTableColumn } from './types'

interface DataTableToolbarProps<T> {
  state: TableState
  columns: Array<DataTableColumn<T>>
  searchPlaceholder?: string
  /** Filter controls (selects, chips) rendered between search and column visibility. */
  filters?: ReactNode
  /** Create button and other page-level actions. */
  actions?: ReactNode
}

/**
 * Search, filters and column visibility for a `DataTable`. Kept separate so a page can
 * drop in its own filter controls without re-implementing the rest of the toolbar.
 */
export function DataTableToolbar<T>({
  state,
  columns,
  searchPlaceholder = 'Search records…',
  filters,
  actions,
}: DataTableToolbarProps<T>) {
  const hideableColumns = columns.filter((column) => column.hideable !== false)

  return (
    <div className="flex flex-col gap-2 border-b border-border p-3 lg:flex-row lg:items-center">
      <div className="relative min-w-0 flex-1 lg:max-w-sm">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={state.searchInput}
          onChange={(event) => state.setSearchInput(event.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="h-8 pl-8"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filters}

        {state.activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={state.resetFilters}>
            <X />
            Clear
            <Badge variant="muted">{state.activeFilterCount}</Badge>
          </Button>
        )}

        {hideableColumns.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <SlidersHorizontal />
                <span className="hidden sm:inline">Columns</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Visible columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {hideableColumns.map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.key}
                  checked={!state.hiddenColumns.includes(column.key)}
                  onCheckedChange={() => state.toggleColumnVisibility(column.key)}
                  onSelect={(event) => event.preventDefault()}
                >
                  {column.header}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {actions && <div className="ml-auto flex items-center gap-2 lg:ml-0">{actions}</div>}
      </div>
    </div>
  )
}
