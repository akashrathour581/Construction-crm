import { AlertTriangle, CalendarClock, FileText, Target, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { KpiCard } from '@/components/common/KpiCard'
import { PageHeader } from '@/components/common/PageHeader'
import { KpiSkeleton } from '@/components/common/Skeletons'
import { StatusBadge } from '@/components/common/StatusBadge'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useCrmHomeQuery } from '@/features/dashboard/hooks/useDashboard'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { formatCompactCurrency, formatDate, formatRelative } from '@/utils/format'

/**
 * Module 2.1 — the CRM landing page.
 *
 * The two panels that matter are the ones nobody asks for: pursuits with no scheduled
 * follow-up, and proposals that have gone quiet.
 */
export default function CrmHomePage() {
  useDocumentTitle('CRM Home')

  const { data, isPending, isError, error, refetch } = useCrmHomeQuery()

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="CRM Home"
        description="Pipeline health at a glance — and the gaps that need closing."
      />

      {isError && <ErrorState error={error} onRetry={() => refetch()} />}
      {isPending && !isError && <KpiSkeleton count={5} />}

      {data && (
        <>
          <section aria-label="Headline figures" className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
            <KpiCard
              label="Active bids"
              value={String(data.activeBids)}
              icon={Target}
              to={paths.opportunities}
            />
            {data.openPipelineValue !== undefined && (
              <KpiCard
                label="Open pipeline"
                value={formatCompactCurrency(data.openPipelineValue)}
                icon={TrendingUp}
                to={paths.opportunities}
              />
            )}
            <KpiCard
              label="Pending proposals"
              value={String(data.pendingProposals)}
              icon={FileText}
              to={paths.proposals}
            />
            <KpiCard
              label={`Aging (${data.agingThresholdDays}+ days)`}
              value={String(data.agingProposals)}
              icon={AlertTriangle}
              tone={data.agingProposals > 0 ? 'warning' : 'neutral'}
              to={`${paths.proposals}?aging=true`}
            />
            <KpiCard
              label="Team overdue tasks"
              value={String(data.teamOverdueTasks)}
              icon={CalendarClock}
              tone={data.teamOverdueTasks > 0 ? 'negative' : 'neutral'}
              to={`${paths.tasks}?bucket=overdue`}
            />
          </section>

          {data.bidsWithoutFollowUp > 0 && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertTitle>
                {data.bidsWithoutFollowUp} open{' '}
                {data.bidsWithoutFollowUp === 1 ? 'pursuit has' : 'pursuits have'} no scheduled
                follow-up
              </AlertTitle>
              <AlertDescription>
                Nothing is booked to chase them. Schedule the next touch before they go quiet.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-start justify-between">
                <div>
                  <CardTitle>Waiting on a next step</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Open pursuits with nothing scheduled
                  </p>
                </div>
                <CardAction>
                  <Link
                    to={`${paths.opportunities}?needsFollowUp=true`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    View all
                  </Link>
                </CardAction>
              </CardHeader>
              <CardContent className="p-0">
                {data.opportunitiesWithoutFollowUp.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      size="sm"
                      title="Every open pursuit has a next step"
                      description="Nothing is drifting."
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Opportunity</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Last contact</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.opportunitiesWithoutFollowUp.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="max-w-56">
                            <Link
                              to={paths.opportunity(row.id)}
                              className="block truncate font-medium hover:text-primary hover:underline"
                            >
                              {row.name}
                            </Link>
                            <span className="block truncate text-xs text-muted-foreground">
                              {row.companyName}
                            </span>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={row.status} />
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {row.lastInteractionAt
                              ? formatRelative(row.lastInteractionAt)
                              : 'Never'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between">
                <div>
                  <CardTitle>Recent communications</CardTitle>
                  <p className="text-xs text-muted-foreground">Latest logged interactions</p>
                </div>
                <CardAction>
                  <Link
                    to={paths.interactions}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    View all
                  </Link>
                </CardAction>
              </CardHeader>
              <CardContent className="p-0">
                {data.recentCommunications.length === 0 ? (
                  <div className="p-4">
                    <EmptyState size="sm" title="No interactions logged yet" />
                  </div>
                ) : (
                  <ul className="max-h-[420px] overflow-y-auto scrollbar-thin">
                    {data.recentCommunications.map((entry) => (
                      <li key={entry.id} className="border-b border-border last:border-b-0">
                        <Link
                          to={entry.link || paths.interactions}
                          className="block px-4 py-3 transition-colors hover:bg-muted/50"
                        >
                          <span className="block truncate text-sm font-medium">
                            {entry.subject}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                            <UserAvatar
                              user={{ fullName: entry.user, avatarUrl: null }}
                              size="xs"
                            />
                            {entry.user}
                            <span aria-hidden="true">·</span>
                            {entry.type}
                            <span aria-hidden="true">·</span>
                            {formatDate(entry.occurredAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
