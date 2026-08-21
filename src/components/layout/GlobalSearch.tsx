import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  Contact as ContactIcon,
  FolderKanban,
  HardHat,
  Loader2,
  Search,
  Workflow,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'
import { directoryService } from '@/services/directoryService'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setGlobalSearchOpen } from '@/store/slices/uiSlice'
import type { GlobalSearchResult } from '@/types'

type SearchKind = GlobalSearchResult['kind']

const KIND_ICONS: Record<SearchKind, LucideIcon> = {
  company: Building2,
  contact: ContactIcon,
  opportunity: Workflow,
  project: FolderKanban,
  bidder: HardHat,
}

const KIND_LABELS: Record<SearchKind, string> = {
  company: 'Company',
  contact: 'Contact',
  opportunity: 'Opportunity',
  project: 'Project',
  bidder: 'Bidder',
}

/**
 * Global search across the shared directory, projects and opportunities.
 *
 * Opened from the header or with ⌘K / Ctrl+K. Arrow keys move the selection and Enter
 * navigates, so it is fully usable without a mouse.
 */
export function GlobalSearch() {
  const dispatch = useAppDispatch()
  const open = useAppSelector((state) => state.ui.globalSearchOpen)
  const navigate = useNavigate()

  const [term, setTerm] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const debouncedTerm = useDebouncedValue(term, 250)

  const { data: results = [], isFetching } = useQuery({
    queryKey: queryKeys.directory.search(debouncedTerm),
    queryFn: () => directoryService.search(debouncedTerm),
    enabled: open && debouncedTerm.trim().length >= 2,
    staleTime: 30_000,
  })

  // Reset between openings so the previous query is never shown to the next search.
  useEffect(() => {
    if (!open) {
      setTerm('')
      setHighlighted(0)
    }
  }, [open])

  useEffect(() => {
    setHighlighted(0)
  }, [results])

  const go = (href: string) => {
    dispatch(setGlobalSearchOpen(false))
    navigate(href)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (results.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlighted((current) => (current + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((current) => (current - 1 + results.length) % results.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      go(results[highlighted].href)
    }
  }

  const showHint = debouncedTerm.trim().length < 2
  const showEmpty = !showHint && !isFetching && results.length === 0

  return (
    <Dialog open={open} onOpenChange={(next) => dispatch(setGlobalSearchOpen(next))}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl" showCloseButton={false}>
        <DialogHeader className="sr-only">
          <DialogTitle>Search</DialogTitle>
          <DialogDescription>
            Search companies, contacts, vendors, subcontractors, projects and opportunities.
          </DialogDescription>
        </DialogHeader>

        <div className="relative border-b border-border">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            autoFocus
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search records…"
            aria-label="Search records"
            aria-controls="global-search-results"
            className="h-12 rounded-none border-0 pl-10 shadow-none focus-visible:ring-0"
          />
          {isFetching && (
            <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
          )}
        </div>

        <div id="global-search-results" className="max-h-80 overflow-y-auto p-2 scrollbar-thin">
          {showHint && (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              Type at least two characters to search the shared directory.
            </p>
          )}
          {showEmpty && (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              No records match “{debouncedTerm}”.
            </p>
          )}
          <ul role="listbox" aria-label="Search results">
            {results.map((result, index) => {
              const Icon = KIND_ICONS[result.kind] ?? Building2
              return (
                <li key={result.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === highlighted}
                    onMouseEnter={() => setHighlighted(index)}
                    onClick={() => go(result.href)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors',
                      index === highlighted ? 'bg-muted' : 'hover:bg-muted/60',
                    )}
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{result.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {result.subtitle}
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] tracking-wide text-muted-foreground uppercase">
                      {KIND_LABELS[result.kind]}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="flex items-center gap-3 border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
          <span>
            <kbd className="rounded border border-border px-1">↑</kbd>{' '}
            <kbd className="rounded border border-border px-1">↓</kbd> to navigate
          </span>
          <span>
            <kbd className="rounded border border-border px-1">Enter</kbd> to open
          </span>
          <span className="ml-auto">
            <kbd className="rounded border border-border px-1">Esc</kbd> to close
          </span>
        </div>
      </DialogContent>
    </Dialog>
  )
}
