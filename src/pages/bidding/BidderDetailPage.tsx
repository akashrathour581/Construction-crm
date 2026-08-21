import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  HardHat,
  Mail,
  Pencil,
  Phone,
  PhoneCall,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { DetailGrid } from '@/components/common/DetailGrid'
import { DetailPageShell } from '@/components/common/DetailPageShell'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SummaryStat } from '@/components/common/SummaryStat'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  BidderFormDialog,
} from '@/features/bidding/components/BiddingFormDialogs'
import {
  DeclineBidderDialog,
  LogBidderActivityDialog,
  MarkBidExpectedDialog,
  MarkBidReceivedDialog,
} from '@/features/bidding/components/BidderActionDialogs'
import { useBidderActivitiesQuery, useBidderQuery } from '@/features/bidding/hooks/useBidding'
import { paths } from '@/routes/paths'
import { useCanViewFinancials, usePermission } from '@/store/hooks'
import { formatCurrency, formatDate, formatDayHeading, formatRelative, formatTime } from '@/utils/format'

type BidderDialog = 'log' | 'expected' | 'received' | 'decline' | 'edit' | null

export default function BidderDetailPage() {
  const { id = '' } = useParams()
  const query = useBidderQuery(id)
  const bidder = query.data

  const activitiesQuery = useBidderActivitiesQuery(id)
  const canEdit = usePermission('bidders', 'edit')
  const canSeeMoney = useCanViewFinancials()

  const [dialog, setDialog] = useState<BidderDialog>(null)

  const activities = activitiesQuery.data?.results ?? []

  return (
    <DetailPageShell
      isLoading={query.isPending}
      isError={query.isError}
      error={query.error}
      onRetry={() => query.refetch()}
      recordLabel={bidder ? `${bidder.companyName} — ${bidder.packageName}` : undefined}
      backTo={paths.projects}
      backLabel="Back to projects"
    >
      {bidder && (
        <>
          <PageHeader
            eyebrow={
              <>
                <HardHat className="size-3.5" aria-hidden="true" />
                <Link
                  to={paths.project(bidder.projectId)}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {bidder.projectName}
                </Link>
                <span aria-hidden="true">·</span>
                {bidder.packageName}
              </>
            }
            title={bidder.companyName}
            actions={
              canEdit && (
                <div className="flex flex-wrap gap-2">
                  {!bidder.isClosed && (
                    <>
                      <Button onClick={() => setDialog('log')}>
                        <PhoneCall />
                        Log outreach
                      </Button>
                      <Button variant="outline" onClick={() => setDialog('expected')}>
                        <Clock />
                        Bid expected
                      </Button>
                      <Button variant="outline" onClick={() => setDialog('received')}>
                        <CheckCircle2 />
                        Bid received
                      </Button>
                      <Button variant="outline" onClick={() => setDialog('decline')}>
                        <Ban />
                        Declined
                      </Button>
                    </>
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Edit bidder"
                    onClick={() => setDialog('edit')}
                  >
                    <Pencil />
                  </Button>
                </div>
              )
            }
            meta={
              <>
                <StatusBadge status={bidder.status} withDot />
                {bidder.contactPhone && (
                  <a
                    href={`tel:${bidder.contactPhone}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Phone className="size-3.5" aria-hidden="true" />
                    {bidder.contactPhone}
                  </a>
                )}
                {bidder.contactEmail && (
                  <a
                    href={`mailto:${bidder.contactEmail}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Mail className="size-3.5" aria-hidden="true" />
                    {bidder.contactEmail}
                  </a>
                )}
                <Link
                  to={paths.company(bidder.company)}
                  className="text-xs font-medium hover:text-primary hover:underline"
                >
                  View company record
                </Link>
              </>
            }
          />

          {bidder.status === 'Declined' && bidder.declineReasonName && (
            <Alert variant="destructive">
              <Ban />
              <AlertTitle>Declined — {bidder.declineReasonName}</AlertTitle>
              {bidder.declineNotes && (
                <AlertDescription className="text-foreground">
                  {bidder.declineNotes}
                </AlertDescription>
              )}
            </Alert>
          )}

          {bidder.status === 'Bid received' && (
            <Alert variant="success">
              <CheckCircle2 />
              <AlertTitle>
                Bid received {bidder.bidReceivedAt ? formatRelative(bidder.bidReceivedAt) : ''}
              </AlertTitle>
              <AlertDescription>
                Open follow-ups for this bidder were closed automatically.
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <SummaryStat label="Outreach attempts" value={String(bidder.outreachAttempts)} />
              <SummaryStat
                label="Last contact"
                value={
                  bidder.lastInteractionAt ? formatRelative(bidder.lastInteractionAt) : 'Never'
                }
              />
              <SummaryStat
                label="Next follow-up"
                value={
                  bidder.nextFollowUpDate ? formatDate(bidder.nextFollowUpDate) : 'None scheduled'
                }
                tone={bidder.nextFollowUpDate ? 'default' : 'warning'}
              />
              {canSeeMoney ? (
                <SummaryStat
                  label="Bid amount"
                  value={bidder.bidAmount ? formatCurrency(Number(bidder.bidAmount)) : '—'}
                />
              ) : (
                <SummaryStat
                  label="Expected bid"
                  value={bidder.expectedBidDate ? formatDate(bidder.expectedBidDate) : '—'}
                />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <DetailGrid
                fields={[
                  { label: 'Package', value: bidder.packageName },
                  {
                    label: 'Project',
                    value: (
                      <Link
                        to={paths.project(bidder.projectId)}
                        className="hover:text-primary hover:underline"
                      >
                        {bidder.projectName}
                      </Link>
                    ),
                  },
                  { label: 'Contact', value: bidder.contactName ?? '—' },
                  { label: 'Owner', value: <UserAvatar user={bidder.owner} size="xs" showName /> },
                  {
                    label: 'Expected bid date',
                    value: bidder.expectedBidDate ? formatDate(bidder.expectedBidDate) : '—',
                  },
                  {
                    label: 'Bid received',
                    value: bidder.bidReceivedAt ? formatDate(bidder.bidReceivedAt) : '—',
                  },
                  { label: 'Notes', value: bidder.notes || '—', wide: true },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Outreach history</CardTitle>
              <p className="text-xs text-muted-foreground">
                Every attempt and status change, kept whatever the outcome.
              </p>
            </CardHeader>
            <CardContent>
              {activitiesQuery.isPending && (
                <p className="text-sm text-muted-foreground">Loading history…</p>
              )}

              {!activitiesQuery.isPending && activities.length === 0 && (
                <EmptyState
                  size="sm"
                  title="No outreach logged yet"
                  description="Log the first call or email to start the history."
                  action={
                    canEdit && !bidder.isClosed ? (
                      <Button size="sm" onClick={() => setDialog('log')}>
                        <PhoneCall />
                        Log outreach
                      </Button>
                    ) : undefined
                  }
                />
              )}

              <ul className="flex flex-col">
                {activities.map((activity) => (
                  <li key={activity.id} className="relative flex gap-3 pb-4 last:pb-0">
                    <span
                      className="absolute top-7 bottom-0 left-3.5 w-px bg-border last:hidden"
                      aria-hidden="true"
                    />
                    <span
                      className="relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground ring-4 ring-background"
                      aria-hidden="true"
                    >
                      <PhoneCall className="size-3.5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Badge variant="muted" className="text-[10px] tracking-wide uppercase">
                          {activity.activityType}
                        </Badge>
                        {activity.outcome && (
                          <StatusBadge status={activity.outcome} />
                        )}
                      </div>

                      {activity.statusFrom && activity.statusTo && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={activity.statusFrom} />
                          <ArrowRight className="size-3 text-muted-foreground" aria-hidden="true" />
                          <StatusBadge status={activity.statusTo} />
                        </div>
                      )}

                      {activity.notes && (
                        <p className="mt-2 rounded-md border border-border bg-muted/40 p-2.5 text-sm whitespace-pre-line">
                          {activity.notes}
                        </p>
                      )}

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <UserAvatar user={activity.loggedBy} size="xs" />
                        <span>{activity.loggedBy?.fullName ?? 'System'}</span>
                        <span aria-hidden="true">·</span>
                        <time dateTime={activity.occurredAt}>
                          {formatDayHeading(activity.occurredAt)} at{' '}
                          {formatTime(activity.occurredAt)}
                        </time>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <LogBidderActivityDialog
            open={dialog === 'log'}
            onOpenChange={(open) => !open && setDialog(null)}
            bidder={bidder}
          />
          <MarkBidExpectedDialog
            open={dialog === 'expected'}
            onOpenChange={(open) => !open && setDialog(null)}
            bidder={bidder}
          />
          <MarkBidReceivedDialog
            open={dialog === 'received'}
            onOpenChange={(open) => !open && setDialog(null)}
            bidder={bidder}
          />
          <DeclineBidderDialog
            open={dialog === 'decline'}
            onOpenChange={(open) => !open && setDialog(null)}
            bidder={bidder}
          />
          <BidderFormDialog
            open={dialog === 'edit'}
            onOpenChange={(open) => !open && setDialog(null)}
            bidder={bidder}
          />
        </>
      )}
    </DetailPageShell>
  )
}
