import { FolderKanban, Layers, Pencil, Plus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { DetailGrid } from '@/components/common/DetailGrid'
import { DetailPageShell } from '@/components/common/DetailPageShell'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { SummaryStat } from '@/components/common/SummaryStat'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  BidderFormDialog,
  PackageFormDialog,
  ProjectFormDialog,
} from '@/features/bidding/components/BiddingFormDialogs'
import {
  useBiddersQuery,
  usePackagesQuery,
  useProjectQuery,
} from '@/features/bidding/hooks/useBidding'
import { paths } from '@/routes/paths'
import { usePermission } from '@/store/hooks'
import type { ID } from '@/types'
import { formatDate, formatRelative } from '@/utils/format'

/**
 * A project page answers one question: is every package covered?
 *
 * Packages are listed with their bidders inline rather than on a separate page — one
 * fewer click for the coordinator, who lives in this view.
 */
export default function ProjectDetailPage() {
  const { id = '' } = useParams()
  const query = useProjectQuery(id)
  const project = query.data

  const canEdit = usePermission('projects', 'edit')
  const canAddPackage = usePermission('packages', 'create')
  const canAddBidder = usePermission('bidders', 'create')

  const [editOpen, setEditOpen] = useState(false)
  const [packageOpen, setPackageOpen] = useState(false)
  const [bidderPackageId, setBidderPackageId] = useState<ID | null>(null)

  const packagesQuery = usePackagesQuery(
    { pageSize: 50, filters: { project: id }, ordering: 'sortOrder' },
    { enabled: Boolean(id) },
  )
  const biddersQuery = useBiddersQuery(
    { pageSize: 200, filters: { package__project: id }, ordering: 'companyName' },
    { enabled: Boolean(id) },
  )

  const bidders = biddersQuery.data?.results ?? []
  const packages = packagesQuery.data?.results ?? []

  const coverage =
    project && project.bidderCount > 0
      ? Math.round((project.bidsReceived / project.bidderCount) * 100)
      : 0

  return (
    <DetailPageShell
      isLoading={query.isPending}
      isError={query.isError}
      error={query.error}
      onRetry={() => query.refetch()}
      recordLabel={project?.name}
      backTo={paths.projects}
      backLabel="Back to projects"
    >
      {project && (
        <>
          <PageHeader
            eyebrow={
              <>
                <FolderKanban className="size-3.5" aria-hidden="true" />
                {project.projectNumber || 'No project number'}
                {project.location && (
                  <>
                    <span aria-hidden="true">·</span>
                    {project.location}
                  </>
                )}
              </>
            }
            title={project.name}
            actions={
              <div className="flex flex-wrap gap-2">
                {canAddPackage && (
                  <Button variant="outline" onClick={() => setPackageOpen(true)}>
                    <Plus />
                    Package
                  </Button>
                )}
                {canEdit && (
                  <Button variant="outline" onClick={() => setEditOpen(true)}>
                    <Pencil />
                    Edit
                  </Button>
                )}
              </div>
            }
            meta={
              <>
                <StatusBadge status={project.status} withDot />
                {project.transferredFromCrm && <Badge variant="muted">Transferred from CRM</Badge>}
                {project.clientName && (
                  <Link
                    to={project.client ? paths.company(project.client) : paths.companies}
                    className="text-xs font-medium hover:text-primary hover:underline"
                  >
                    {project.clientName}
                  </Link>
                )}
              </>
            }
          />

          <Card>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <SummaryStat label="Packages" value={String(project.packageCount)} />
              <SummaryStat label="Bidders invited" value={String(project.bidderCount)} />
              <SummaryStat
                label="Bids received"
                value={String(project.bidsReceived)}
                tone="positive"
              />
              <div>
                <p className="text-xs text-muted-foreground">Coverage</p>
                <p className="mt-0.5 text-lg font-semibold tabular-nums">{coverage}%</p>
                <Progress value={coverage} className="mt-1.5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <DetailGrid
                fields={[
                  { label: 'Client', value: project.clientName ?? '—' },
                  {
                    label: 'Bid due',
                    value: project.bidDueDate ? formatDate(project.bidDueDate) : '—',
                  },
                  {
                    label: 'Preconstruction owner',
                    value: <UserAvatar user={project.preconOwner} size="xs" showName />,
                  },
                  { label: 'Location', value: project.location || '—' },
                  { label: 'Notes', value: project.notes || '—', wide: true },
                ]}
              />
            </CardContent>
          </Card>

          {packages.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No packages yet"
              description="Add a trade package, then invite subcontractors to quote it."
              action={
                canAddPackage ? (
                  <Button onClick={() => setPackageOpen(true)}>
                    <Plus />
                    Add package
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="flex flex-col gap-5">
              {packages.map((pkg) => {
                const packageBidders = bidders.filter((bidder) => bidder.package === pkg.id)
                return (
                  <Card key={pkg.id}>
                    <CardHeader className="flex-row items-start justify-between">
                      <div>
                        <CardTitle>{pkg.name}</CardTitle>
                        <p className="text-xs text-muted-foreground">
                          {[pkg.tradeName, pkg.dueDate ? `due ${formatDate(pkg.dueDate)}` : null]
                            .filter(Boolean)
                            .join(' · ') || 'No trade set'}
                          {' · '}
                          {pkg.bidsReceived}/{pkg.bidderCount} received
                        </p>
                      </div>
                      {canAddBidder && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setBidderPackageId(pkg.id)}
                        >
                          <UserPlus />
                          Invite
                        </Button>
                      )}
                    </CardHeader>
                    <CardContent className="p-0">
                      {packageBidders.length === 0 ? (
                        <p className="p-4 text-center text-sm text-muted-foreground">
                          No subcontractors invited to this package yet.
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Subcontractor</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className="text-right">Attempts</TableHead>
                              <TableHead>Next follow-up</TableHead>
                              <TableHead>Last contact</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {packageBidders.map((bidder) => (
                              <TableRow key={bidder.id}>
                                <TableCell className="max-w-56">
                                  <Link
                                    to={paths.bidder(bidder.id)}
                                    className="block truncate font-medium hover:text-primary hover:underline"
                                  >
                                    {bidder.companyName}
                                  </Link>
                                  {bidder.contactName && (
                                    <span className="block truncate text-xs text-muted-foreground">
                                      {bidder.contactName}
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <StatusBadge status={bidder.status} />
                                </TableCell>
                                <TableCell className="text-right tabular-nums">
                                  {bidder.outreachAttempts}
                                </TableCell>
                                <TableCell className="text-muted-foreground">
                                  {bidder.nextFollowUpDate
                                    ? formatDate(bidder.nextFollowUpDate)
                                    : '—'}
                                </TableCell>
                                <TableCell className="text-muted-foreground">
                                  {bidder.lastInteractionAt
                                    ? formatRelative(bidder.lastInteractionAt)
                                    : 'Never'}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}

          <ProjectFormDialog open={editOpen} onOpenChange={setEditOpen} project={project} />
          <PackageFormDialog
            open={packageOpen}
            onOpenChange={setPackageOpen}
            defaultProjectId={project.id}
          />
          <BidderFormDialog
            open={Boolean(bidderPackageId)}
            onOpenChange={(open) => !open && setBidderPackageId(null)}
            defaultProjectId={project.id}
            defaultPackageId={bidderPackageId ?? undefined}
          />
        </>
      )}
    </DetailPageShell>
  )
}
