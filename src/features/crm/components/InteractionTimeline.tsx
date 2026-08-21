import {
  ArrowRight,
  ArrowRightLeft,
  CalendarDays,
  FileText,
  History,
  Loader2,
  Mail,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Plus,
  Trash2,
  Pencil,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { StatusBadge } from '@/components/common/StatusBadge'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { usePermission } from '@/store/hooks'
import type { InteractionScope } from '@/services'
import type { Interaction, InteractionType } from '@/types'
import { formatDayHeading, formatTime } from '@/utils/format'

import { useDeleteInteraction, useTimelineQuery } from '../hooks/useCrm'
import { InteractionFormDialog, type InteractionLinks } from './InteractionFormDialog'

/** One icon per interaction type. Anything unmapped falls back to a generic marker. */
const TYPE_ICONS: Partial<Record<InteractionType, LucideIcon>> = {
  'Phone Call': Phone,
  Email: Mail,
  'Text Message': MessageSquare,
  Meeting: CalendarDays,
  'Site Walk': CalendarDays,
  'Proposal Sent': FileText,
  'Proposal Follow-up': FileText,
  'Estimate Revision': FileText,
  'Contract Discussion': FileText,
  'Referral Received': MessageSquare,
  'Vendor/Sub Communication': MessageSquare,
  'Internal Note': FileText,
  'Status Change': ArrowRightLeft,
}

/** Filter chips, in display order. */
const FILTERS: Array<{ label: string; type?: InteractionType }> = [
  { label: 'All' },
  { label: 'Calls', type: 'Phone Call' },
  { label: 'Emails', type: 'Email' },
  { label: 'Meetings', type: 'Meeting' },
  { label: 'Site Walks', type: 'Site Walk' },
  { label: 'Proposals', type: 'Proposal Sent' },
  { label: 'Notes', type: 'Internal Note' },
  { label: 'Status Changes', type: 'Status Change' },
]

interface InteractionTimelineProps {
  /** Which record's history to show. Drives both the query and new-interaction links. */
  scope: InteractionScope
  /** Extra records a new interaction should also link to. */
  defaultLinks?: InteractionLinks
  contextLabel?: string
  showAddButton?: boolean
  className?: string
}

/**
 * The shared interaction timeline.
 *
 * One component serves companies, contacts, opportunities and bidders — the caller only
 * changes `scope`. Entries group by day with sticky headings so a long pursuit history
 * stays readable while scrolling.
 */
export function InteractionTimeline({
  scope,
  defaultLinks,
  contextLabel,
  showAddButton = true,
  className,
}: InteractionTimelineProps) {
  const [activeType, setActiveType] = useState<InteractionType | undefined>()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Interaction | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Interaction | null>(null)

  const canLog = usePermission('interactions', 'create')
  const canEdit = usePermission('interactions', 'edit')
  const deleteMutation = useDeleteInteraction()

  const query = useTimelineQuery(scope, activeType)

  const entries = useMemo(
    () => query.data?.pages.flatMap((page) => page.results) ?? [],
    [query.data],
  )

  /** Group by calendar day, preserving the newest-first order the API returned. */
  const groups = useMemo(() => {
    const byDay = new Map<string, Interaction[]>()
    for (const entry of entries) {
      const key = new Date(entry.occurredAt).toDateString()
      const bucket = byDay.get(key)
      if (bucket) bucket.push(entry)
      else byDay.set(key, [entry])
    }
    return Array.from(byDay.entries())
  }, [entries])

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  return (
    <section className={cn('flex flex-col gap-4', className)} aria-label="Interaction timeline">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div
          role="group"
          aria-label="Filter interactions by type"
          className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 pb-1 scrollbar-thin"
        >
          {FILTERS.map((filter) => {
            const isActive = activeType === filter.type
            return (
              <button
                key={filter.label}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveType(filter.type)}
                className={cn(
                  'shrink-0 rounded-full border px-2.5 py-1 text-xs whitespace-nowrap transition-colors',
                  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  isActive
                    ? 'border-primary bg-accent font-medium text-accent-foreground'
                    : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                {filter.label}
              </button>
            )
          })}
        </div>

        {showAddButton && canLog && (
          <Button size="sm" onClick={openCreate} className="shrink-0">
            <Plus />
            Log interaction
          </Button>
        )}
      </div>

      {query.isError && (
        <ErrorState error={query.error} onRetry={() => query.refetch()} size="sm" />
      )}

      {query.isPending && (
        <div className="space-y-4" aria-busy="true">
          <span className="sr-only">Loading history…</span>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex gap-3">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!query.isPending && !query.isError && entries.length === 0 && (
        <EmptyState
          icon={History}
          size="sm"
          title={activeType ? 'Nothing of that type yet' : 'No history recorded yet'}
          description={
            activeType
              ? 'Try a different filter to see the rest of the history.'
              : 'Log the first call, email or meeting to start the history for this record.'
          }
          action={
            !activeType && showAddButton && canLog ? (
              <Button size="sm" onClick={openCreate}>
                <Plus />
                Log the first interaction
              </Button>
            ) : undefined
          }
        />
      )}

      {groups.map(([day, items]) => (
        <div key={day}>
          <h3 className="sticky top-0 z-10 -mx-1 bg-card/95 px-1 py-1.5 text-xs font-semibold text-muted-foreground backdrop-blur">
            {formatDayHeading(items[0].occurredAt)}
          </h3>
          <ul className="mt-1 flex flex-col">
            {items.map((entry) => {
              const Icon = TYPE_ICONS[entry.interactionType] ?? MessageSquare
              const isEditable = canEdit && !entry.isSystemGenerated

              return (
                <li key={entry.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {/* Rail: a continuous line behind the type markers. */}
                  <span
                    className="absolute top-7 bottom-0 left-3.5 w-px bg-border last:hidden"
                    aria-hidden="true"
                  />
                  <span
                    className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-4 ring-background"
                    aria-hidden="true"
                  >
                    <Icon className="size-3.5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Badge variant="muted" className="text-[10px] tracking-wide uppercase">
                            {entry.interactionType}
                          </Badge>
                          <h4 className="text-sm font-medium break-words">{entry.subject}</h4>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <UserAvatar user={entry.loggedBy} size="xs" />
                          <span>{entry.loggedBy?.fullName ?? 'System'}</span>
                          <span aria-hidden="true">·</span>
                          <time dateTime={entry.occurredAt}>{formatTime(entry.occurredAt)}</time>
                        </div>

                        {entry.statusFrom && entry.statusTo && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={entry.statusFrom} />
                            <ArrowRight
                              className="size-3 text-muted-foreground"
                              aria-hidden="true"
                            />
                            <StatusBadge status={entry.statusTo} />
                          </div>
                        )}

                        {entry.notes && (
                          <p className="mt-2 rounded-md border border-border bg-muted/40 p-2.5 text-sm whitespace-pre-line">
                            {entry.notes}
                          </p>
                        )}
                      </div>

                      {isEditable && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label="Interaction actions"
                            >
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() => {
                                setEditing(entry)
                                setDialogOpen(true)
                              }}
                            >
                              <Pencil />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onSelect={() => setPendingDelete(entry)}
                            >
                              <Trash2 />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {query.hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          className="self-center"
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          {query.isFetchingNextPage && <Loader2 className="animate-spin" />}
          Load earlier history
        </Button>
      )}

      <InteractionFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        interaction={editing}
        contextLabel={contextLabel}
        links={{ ...defaultLinks, [scope.kind]: scope.id }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return
          await deleteMutation.mutateAsync(pendingDelete.id)
          setPendingDelete(null)
        }}
        title="Delete this interaction?"
        description="It will be removed from every timeline it appears on."
        confirmLabel="Delete"
        destructive
        isPending={deleteMutation.isPending}
      />
    </section>
  )
}
