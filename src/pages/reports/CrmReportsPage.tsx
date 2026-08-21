import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Snowflake } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { ChartTooltip } from '@/components/charts/ChartTooltip'
import { axisProps, colorAt, gridProps } from '@/components/charts/chartTheme'
import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { KpiCard } from '@/components/common/KpiCard'
import { PageHeader } from '@/components/common/PageHeader'
import { ChartSkeleton, KpiSkeleton } from '@/components/common/Skeletons'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useCrmReportQuery } from '@/features/dashboard/hooks/useDashboard'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { formatCompactCurrency, formatRelative } from '@/utils/format'

const COLD_PERIODS = [
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
  { value: '60', label: '60 days' },
  { value: '90', label: '90 days' },
]

/** Module 6 — CRM reporting, including the Going Cold list. */
export default function CrmReportsPage() {
  useDocumentTitle('CRM Reports')

  const [goingColdDays, setGoingColdDays] = useState('30')
  const { data, isPending, isError, error, refetch } = useCrmReportQuery({
    goingColdDays: Number(goingColdDays),
  })

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="CRM Reports"
        description="Pipeline health, proposal throughput and the relationships going quiet."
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
            <KpiCard
              label="Open pursuits"
              value={String(data.opportunityCounts.open)}
              to={paths.opportunities}
            />
            <KpiCard
              label="Win rate"
              value={
                data.winLoss.winRatePercent === null ? '—' : `${data.winLoss.winRatePercent}%`
              }
              hint={`${data.winLoss.won} won · ${data.winLoss.lost} lost`}
              tone={
                data.winLoss.winRatePercent !== null && data.winLoss.winRatePercent >= 50
                  ? 'positive'
                  : 'neutral'
              }
            />
            <KpiCard
              label="Aging proposals"
              value={String(data.proposalCounts.aging)}
              hint={`${data.proposalCounts.pending} pending`}
              tone={data.proposalCounts.aging > 0 ? 'warning' : 'neutral'}
              to={`${paths.proposals}?aging=true`}
            />
            <KpiCard
              label="Missing a follow-up"
              value={String(data.opportunitiesWithoutFollowUp)}
              tone={data.opportunitiesWithoutFollowUp > 0 ? 'warning' : 'neutral'}
              to={`${paths.opportunities}?needsFollowUp=true`}
            />
          </section>

          {data.wonValue !== undefined && (
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard label="Won value" value={formatCompactCurrency(data.wonValue)} />
            </section>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Pipeline by status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.pipelineByStatus}
                    margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid {...gridProps} />
                    <XAxis
                      dataKey="status"
                      {...axisProps}
                      interval={0}
                      tickFormatter={(value: string) =>
                        value.length > 11 ? `${value.slice(0, 10)}…` : value
                      }
                    />
                    <YAxis {...axisProps} width={32} allowDecimals={false} />
                    <Tooltip
                      cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
                      content={<ChartTooltip />}
                    />
                    <Bar dataKey="count" name="Opportunities" radius={[3, 3, 0, 0]} maxBarSize={48}>
                      {data.pipelineByStatus.map((row, index) => (
                        <Cell key={row.status} fill={colorAt(index)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-start justify-between">
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    <Snowflake className="size-4 text-info" aria-hidden="true" />
                    Going cold
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Clients and owners with no contact in the selected period
                  </p>
                </div>
                <Select value={goingColdDays} onValueChange={setGoingColdDays}>
                  <SelectTrigger size="sm" className="w-32" aria-label="Going cold period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COLD_PERIODS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardHeader>
              <CardContent className="p-0">
                {data.goingCold.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      size="sm"
                      title="Everyone has been contacted recently"
                      description="No relationships are drifting."
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Company</TableHead>
                        <TableHead>Owner</TableHead>
                        <TableHead>Last contact</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.goingCold.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="max-w-48">
                            <Link
                              to={paths.company(row.id)}
                              className="block truncate font-medium hover:text-primary hover:underline"
                            >
                              {row.name}
                            </Link>
                            <span className="block text-xs text-muted-foreground">
                              {row.companyType}
                            </span>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {row.owner ?? 'Unassigned'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {row.lastInteractionAt
                              ? `${formatRelative(row.lastInteractionAt)} (${row.daysSinceContact}d)`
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
              <CardHeader>
                <CardTitle>Activity by team member</CardTitle>
                <p className="text-xs text-muted-foreground">Interactions logged in the last 30 days</p>
              </CardHeader>
              <CardContent className="p-0">
                {data.activityByTeamMember.length === 0 ? (
                  <div className="p-4">
                    <EmptyState size="sm" title="No interactions logged in this period" />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Person</TableHead>
                        <TableHead className="text-right">Interactions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.activityByTeamMember.map((row) => (
                        <TableRow key={row.userId}>
                          <TableCell className="font-medium">{row.name}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.interactions}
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
