import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { TableState } from '@/hooks/useTableState'
import { formatNumber } from '@/utils/format'
import type { Page } from '@/types'

const PAGE_SIZES = [10, 25, 50, 100]

interface DataTablePaginationProps {
  page: Page<unknown> | undefined
  state: TableState
}

export function DataTablePagination({ page, state }: DataTablePaginationProps) {
  if (!page || page.count === 0) return null

  const firstRow = (page.page - 1) * page.pageSize + 1
  const lastRow = Math.min(page.page * page.pageSize, page.count)

  return (
    <div className="flex flex-col gap-3 border-t border-border p-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Showing <span className="font-medium text-foreground">{formatNumber(firstRow)}</span>–
        <span className="font-medium text-foreground">{formatNumber(lastRow)}</span> of{' '}
        <span className="font-medium text-foreground">{formatNumber(page.count)}</span>
      </p>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="flex items-center gap-2">
          <label htmlFor="rows-per-page" className="text-xs text-muted-foreground">
            Rows
          </label>
          <Select
            value={String(state.pageSize)}
            onValueChange={(value) => state.setPageSize(Number(value))}
          >
            <SelectTrigger id="rows-per-page" size="sm" className="w-18">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-1">
          <span className="mr-1 text-xs text-muted-foreground">
            Page {page.page} of {page.totalPages}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous page"
            disabled={!page.hasPrevious}
            onClick={() => state.setPage(page.page - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next page"
            disabled={!page.hasNext}
            onClick={() => state.setPage(page.page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
