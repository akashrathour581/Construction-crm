import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { ChartTooltip } from '@/components/charts/ChartTooltip'
import { axisProps, colorAt, gridProps } from '@/components/charts/chartTheme'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { FilterSelect } from '@/components/common/FilterSelect'
import { KpiCard } from '@/components/common/KpiCard'
import { PageHeader } from '@/components/common/PageHeader'
import { ChartSkeleton, KpiSkeleton } from '@/components/common/Skeletons'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useProjectOptions } from '@/features/bidding/hooks/useBidding'
import { useBidReportQuery } from '@/features/dashboard/hooks/useDashboard'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useTableState } from '@/hooks/useTableState'
import { BIDDER_STATUSES } from '@/types'

const FILTER_KEYS = ['project', 'owner', 'status']

/** Module 14 — outreach funnel, response rate and decline breakdown. */
export default function BidReportsPage() {
  useDocumentTitle('Bid Reports')

  const state = useTableState({ tableId: 'bid-reports', filterKeys: FILTER_KEYS })
  const { data: projectOptions = [] } = useProjectOptions()
  const { data: userOptions = [] } = useUserOptions()

  const { data, isPending, isError, error, refetch } = useBidReportQuery({
    project: state.filters.project,
    owner: state.filters.owner,
    status: state.filters.status as never,
  })

  const funnelData = data
    ? [
        { stage: 'Not contacted', count: data.funnel.notContacted },
        { stage: 'Attempted', count: data.funnel.attempted },
        { stage: 'Contacted', count: data.funnel.contacted },
        { stage: 'Interested', count: data.funnel.interested },
        { stage: 'Follow-up', count: data.funnel.followUpNeeded },
        { stage: 'Bid expected', count: data.funnel.bidExpected },
        { stage: 'Bid received', count: data.funnel.bidReceived },
        { stage: 'Declined', count: data.funnel.declined },
      ]
    : []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Bid Follow-Up Reports"
        description="How outreach is converting, and where it is stalling."
        actions={
          <div className="flex flex-wrap gap-2">
            <FilterSelect
              label="Project"
              value={state.filters.project}
              onChange={(value) => state.setFilter('project', value)}
              options={projectOptions}
              allLabel="All projects"
            />
            <FilterSelect
              label="Owner"
              value={state.filters.owner}
              onChange={(value) => state.setFilter('owner', value)}
              options={userOptions}
              allLabel="Everyone"
            />
            <FilterSelect
              label="Status"
              value={state.filters.status}
              onChange={(value) => state.setFilter('status', value)}
              options={BIDDER_STATUSES}
            />
          </div>
        }
      />

      {isError && <ErrorState error={error} onRetry={() => refetch()} />}
      {isPending && !isError && (
        <>
          <KpiSkeleton count={4} />
          <ChartSkeleton />
        </>
      )}

      {data && (
        <>
          <section aria-label="Headline figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Total bidders" value={String(data.totalBidders)} />
            <KpiCard
              label="Bids received"
              value={String(data.funnel.bidReceived)}
              tone="positive"
            />
            <KpiCard
              label="Response rate"
              value={
                data.responseRatePercent === null ? 'Not enough data' : `${data.responseRatePercent}%`
              }
              hint="Received or declined, of all invited"
            />
            <KpiCard
              label="Attempts per bid"
              value={
                data.attemptsPerReceivedBid === null
                  ? '—'
                  : String(data.attemptsPerReceivedBid)
              }
              hint={`${data.totalOutreachAttempts} attempts total`}
            />
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Outreach funnel</CardTitle>
              <p className="text-xs text-muted-foreground">Bidders by current status</p>
            </CardHeader>
            <CardContent>
              {data.totalBidders === 0 ? (
                <EmptyState
                  size="sm"
                  title="No bidders in scope"
                  description="Invite subcontractors to a package to start collecting data."
                />
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={funnelData}
                      margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="stage" {...axisProps} interval={0} />
                      <YAxis {...axisProps} width={32} allowDecimals={false} />
                      <Tooltip
                        cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                        content={<ChartTooltip />}
                      />
                      <Bar dataKey="count" name="Bidders" radius={[3, 3, 0, 0]} maxBarSize={48}>
                        {funnelData.map((row, index) => (
                          <Cell key={row.stage} fill={colorAt(index)} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Why subcontractors decline</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {data.declineReasons.length === 0 ? (
                  <div className="p-4">
                    <EmptyState size="sm" title="No declines recorded" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Reason</TableHead>
                        <TableHead className="text-right">Count</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.declineReasons.map((row) => (
                        <TableRow key={row.reason}>
                          <TableCell>{row.reason}</TableCell>
                          <TableCell className="text-right tabular-nums">{row.count}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Activity by person</CardTitle>
                <p className="text-xs text-muted-foreground">Outreach logged in scope</p>
              </CardHeader>
              <CardContent className="p-0">
                {data.activityByPerson.length === 0 ? (
                  <div className="p-4">
                    <EmptyState size="sm" title="No outreach logged" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Person</TableHead>
                        <TableHead className="text-right">Activities</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.activityByPerson.map((row) => (
                        <TableRow key={row.userId}>
                          <TableCell className="font-medium">{row.name}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.activities}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
