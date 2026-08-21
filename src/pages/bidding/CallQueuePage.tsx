import { Mail, Phone, PhoneCall, PhoneOff } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { TableSkeleton } from '@/components/common/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useCallQueueQuery } from '@/features/bidding/hooks/useBidding'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useCanViewTeam } from '@/store/hooks'
import { formatDate } from '@/utils/format'

/**
 * Module 10 — the call queue.
 *
 * A bidder appears when it has a follow-up due today or overdue and has not already
 * produced a bid or a decline. The rule lives on the server, so this page is a plain
 * rendering of it.
 */
export default function CallQueuePage() {
  useDocumentTitle('Call Queue')

  const canViewTeam = useCanViewTeam()
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const query = useCallQueueQuery({ scope })

  const entries = query.data ?? []
  const overdueCount = entries.filter((entry) => entry.isOverdue).length

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Call Queue"
        description="Subcontractors due a follow-up today or already overdue."
        actions={
          canViewTeam && (
            <div className="flex gap-2">
              {(['mine', 'all'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={scope === option}
                  onClick={() => setScope(option)}
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-sm transition-colors',
                    'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    scope === option
                      ? 'border-primary bg-accent text-accent-foreground'
                      : 'border-border text-muted-foreground hover:bg-muted',
                  )}
                >
                  {option === 'mine' ? 'My queue' : 'Everyone'}
                </button>
              ))}
            </div>
          )
        }
        meta={
          entries.length > 0 && (
            <>
              <Badge variant="muted">{entries.length} to call</Badge>
              {overdueCount > 0 && (
                <Badge className="bg-destructive text-destructive-foreground">
                  {overdueCount} overdue
                </Badge>
              )}
            </>
          )
        }
      />

      {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}

      {query.isPending && (
        <Card>
          <TableSkeleton columns={6} rows={6} />
        </Card>
      )}

      {!query.isPending && !query.isError && entries.length === 0 && (
        <EmptyState
          icon={PhoneOff}
          title="Nothing to chase"
          description={
            scope === 'mine'
              ? 'Your call queue is clear. Follow-ups appear here on the day they fall due.'
              : 'Nobody has an outstanding follow-up right now.'
          }
        />
      )}

      {entries.length > 0 && (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Project / package</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                  <TableHead>Due</TableHead>
                  {scope === 'all' && <TableHead>Owner</TableHead>}
                  <TableHead className="w-24">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id} className={cn(entry.isOverdue && 'bg-destructive/5')}>
                    <TableCell className="max-w-48">
                      <Link
                        to={paths.bidder(entry.id)}
                        className="block truncate font-medium hover:text-primary hover:underline"
                      >
                        {entry.companyName}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-40">
                      <span className="block truncate">{entry.contactName ?? '—'}</span>
                      {entry.contactPhone && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {entry.contactPhone}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-56">
                      <span className="block truncate">{entry.projectName}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {entry.packageName}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={entry.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {entry.outreachAttempts}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'tabular-nums',
                        entry.isOverdue
                          ? 'font-medium text-destructive'
                          : 'text-muted-foreground',
                      )}
                    >
                      {entry.isOverdue ? 'Overdue' : 'Today'}
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(entry.dueDate)}
                        {entry.dueTime ? ` · ${entry.dueTime.slice(0, 5)}` : ''}
                      </span>
                    </TableCell>
                    {scope === 'all' && (
                      <TableCell className="text-muted-foreground">
                        {entry.assignedTo ?? 'Unassigned'}
                      </TableCell>
                    )}
                    <TableCell>
                      <div className="flex items-center gap-1">
                        {entry.contactPhone && (
                          <Button asChild variant="ghost" size="icon-xs" aria-label="Call">
                            <a href={`tel:${entry.contactPhone}`}>
                              <Phone />
                            </a>
                          </Button>
                        )}
                        <Button asChild variant="outline" size="xs">
                          <Link to={paths.bidder(entry.id)}>
                            <PhoneCall />
                            Open
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        <Mail className="mr-1 inline size-3" aria-hidden="true" />
        Bidders drop out of this queue automatically once a bid is received or they decline.
      </p>
    </div>
  )
}
