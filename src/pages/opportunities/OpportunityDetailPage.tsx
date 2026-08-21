import { AlertCircle, ArrowRightLeft, FileText, Pencil, Plus, Send, Target } from 'lucide-react'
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
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { InteractionTimeline } from '@/features/crm/components/InteractionTimeline'
import {
  ChangeStatusDialog,
  TransferToBiddingDialog,
} from '@/features/crm/components/OpportunityActionDialogs'
import { OpportunityFormDialog } from '@/features/crm/components/OpportunityFormDialog'
import { ProposalFormDialog } from '@/features/crm/components/ProposalFormDialog'
import { TaskFormDialog } from '@/features/crm/components/TaskDialogs'
import {
  useOpportunityQuery,
  useProposalsQuery,
  useTasksQuery,
} from '@/features/crm/hooks/useCrm'
import { paths } from '@/routes/paths'
import { useCanViewFinancials, usePermission } from '@/store/hooks'
import { formatCurrency, formatDate, formatRelative } from '@/utils/format'

export default function OpportunityDetailPage() {
  const { id = '' } = useParams()
  const query = useOpportunityQuery(id)
  const opportunity = query.data

  const canEdit = usePermission('opportunities', 'edit')
  const canAddTask = usePermission('tasks', 'create')
  const canAddProposal = usePermission('proposals', 'create')
  const canCreateProject = usePermission('projects', 'create')
  const canSeeMoney = useCanViewFinancials()

  const [editOpen, setEditOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [taskOpen, setTaskOpen] = useState(false)
  const [proposalOpen, setProposalOpen] = useState(false)
  const [transferOpen, setTransferOpen] = useState(false)

  const tasksQuery = useTasksQuery(
    { pageSize: 20, filters: { opportunity: id, scope: 'all' }, ordering: 'dueDate' },
    { enabled: Boolean(id) },
  )
  const proposalsQuery = useProposalsQuery(
    { pageSize: 20, filters: { opportunity: id }, ordering: '-sentDate' },
    { enabled: Boolean(id) },
  )

  return (
    <DetailPageShell
      isLoading={query.isPending}
      isError={query.isError}
      error={query.error}
      onRetry={() => query.refetch()}
      recordLabel={opportunity?.name}
      backTo={paths.opportunities}
      backLabel="Back to opportunities"
    >
      {opportunity && (
        <>
          <PageHeader
            eyebrow={
              <>
                <Target className="size-3.5" aria-hidden="true" />
                <Link
                  to={paths.company(opportunity.company)}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {opportunity.companyName}
                </Link>
                {opportunity.location && (
                  <>
                    <span aria-hidden="true">·</span>
                    {opportunity.location}
                  </>
                )}
              </>
            }
            title={opportunity.name}
            actions={
              <div className="flex flex-wrap gap-2">
                {canAddTask && (
                  <Button variant="outline" onClick={() => setTaskOpen(true)}>
                    <Plus />
                    Follow-up
                  </Button>
                )}
                {canAddProposal && (
                  <Button variant="outline" onClick={() => setProposalOpen(true)}>
                    <Send />
                    Proposal
                  </Button>
                )}
                {canEdit && (
                  <Button variant="outline" onClick={() => setStatusOpen(true)}>
                    <ArrowRightLeft />
                    Change status
                  </Button>
                )}
                {canCreateProject && (
                  <Button variant="outline" onClick={() => setTransferOpen(true)}>
                    Transfer to bidding
                  </Button>
                )}
                {canEdit && (
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Edit opportunity"
                    onClick={() => setEditOpen(true)}
                  >
                    <Pencil />
                  </Button>
                )}
              </div>
            }
            meta={
              <>
                <StatusBadge status={opportunity.status} withDot />
                <StatusBadge status={opportunity.priority} />
                {opportunity.bidDueDate && (
                  <span className="text-xs text-muted-foreground">
                    Bid due {formatDate(opportunity.bidDueDate)}
                  </span>
                )}
              </>
            }
          />

          {opportunity.needsFollowUp && (
            <Alert variant="warning">
              <AlertCircle />
              <AlertTitle>No follow-up scheduled</AlertTitle>
              <AlertDescription>
                This pursuit is open but nothing is booked to chase it. Schedule the next
                touch so it does not go quiet.
              </AlertDescription>
            </Alert>
          )}

          {opportunity.outcomeReason && (
            <Alert variant={opportunity.status === 'Won' ? 'success' : 'destructive'}>
              <ArrowRightLeft />
              <AlertTitle>Marked as {opportunity.status}</AlertTitle>
              <AlertDescription className="text-foreground">
                {opportunity.outcomeReason}
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {canSeeMoney && (
                <>
                  <SummaryStat
                    label="Estimated value"
                    value={
                      opportunity.estimatedValue
                        ? formatCurrency(Number(opportunity.estimatedValue))
                        : '—'
                    }
                  />
                  <SummaryStat
                    label="Proposal value"
                    value={
                      opportunity.proposalValue
                        ? formatCurrency(Number(opportunity.proposalValue))
                        : '—'
                    }
                  />
                </>
              )}
              <SummaryStat
                label="Open follow-ups"
                value={String(opportunity.openTaskCount)}
                tone={opportunity.needsFollowUp ? 'warning' : 'default'}
                hint={
                  opportunity.nextFollowUpDate
                    ? `Next ${formatDate(opportunity.nextFollowUpDate)}`
                    : 'None scheduled'
                }
              />
              <SummaryStat
                label="Last contact"
                value={
                  opportunity.lastInteractionAt
                    ? formatRelative(opportunity.lastInteractionAt)
                    : 'Never'
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent>
              <DetailGrid
                fields={[
                  {
                    label: 'Company',
                    value: (
                      <Link
                        to={paths.company(opportunity.company)}
                        className="hover:text-primary hover:underline"
                      >
                        {opportunity.companyName}
                      </Link>
                    ),
                  },
                  {
                    label: 'Primary contact',
                    value: opportunity.primaryContact ? (
                      <Link
                        to={paths.contact(opportunity.primaryContact)}
                        className="hover:text-primary hover:underline"
                      >
                        {opportunity.primaryContactName}
                      </Link>
                    ) : (
                      '—'
                    ),
                  },
                  {
                    label: 'Assigned to',
                    value: <UserAvatar user={opportunity.assignedTo} size="xs" showName />,
                  },
                  {
                    label: 'Estimator',
                    value: <UserAvatar user={opportunity.estimator} size="xs" showName />,
                  },
                  { label: 'Location', value: opportunity.location || '—' },
                  {
                    label: 'Bid due',
                    value: opportunity.bidDueDate ? formatDate(opportunity.bidDueDate) : '—',
                  },
                  { label: 'Created', value: formatDate(opportunity.createdAt) },
                  { label: 'Priority', value: opportunity.priority },
                  { label: 'Notes', value: opportunity.notes || '—', wide: true },
                ]}
              />
            </CardContent>
          </Card>

          <Tabs defaultValue="timeline">
            <TabsList>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="tasks">
                Follow-ups ({tasksQuery.data?.count ?? 0})
              </TabsTrigger>
              <TabsTrigger value="proposals">
                Proposals ({proposalsQuery.data?.count ?? 0})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="timeline">
              <Card>
                <CardContent>
                  {/*
                    The pursuit narrative — every call, meeting and status change in order.
                    This is the record an estimator reads to reconstruct how a job was won.
                  */}
                  <InteractionTimeline
                    scope={{ kind: 'opportunity', id: opportunity.id }}
                    defaultLinks={{
                      company: opportunity.company,
                      contact: opportunity.primaryContact,
                    }}
                    contextLabel={opportunity.name}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="tasks">
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle>Follow-ups</CardTitle>
                  {canAddTask && (
                    <Button size="sm" variant="outline" onClick={() => setTaskOpen(true)}>
                      <Plus />
                      Schedule
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  {tasksQuery.data && tasksQuery.data.results.length > 0 ? (
                    <ul>
                      {tasksQuery.data.results.map((task) => (
                        <li
                          key={task.id}
                          className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {task.title}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {formatDate(task.dueDate)} ·{' '}
                              {task.assignedTo?.fullName ?? 'Unassigned'}
                            </span>
                          </span>
                          <StatusBadge status={task.isOverdue ? 'Overdue' : task.status} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4">
                      <EmptyState
                        size="sm"
                        title="Nothing scheduled"
                        description="Book the next touch so this pursuit keeps moving."
                        action={
                          canAddTask ? (
                            <Button size="sm" onClick={() => setTaskOpen(true)}>
                              <Plus />
                              Schedule follow-up
                            </Button>
                          ) : undefined
                        }
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="proposals">
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle>Proposals</CardTitle>
                  {canAddProposal && (
                    <Button size="sm" variant="outline" onClick={() => setProposalOpen(true)}>
                      <Plus />
                      Record proposal
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  {proposalsQuery.data && proposalsQuery.data.results.length > 0 ? (
                    <ul>
                      {proposalsQuery.data.results.map((proposal) => (
                        <li
                          key={proposal.id}
                          className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
                        >
                          <FileText
                            className="size-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium">
                              {proposal.amount
                                ? formatCurrency(Number(proposal.amount))
                                : 'Amount hidden'}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              Sent {formatDate(proposal.sentDate)} · {proposal.ageInDays} days ago
                            </span>
                          </span>
                          {proposal.isAging && (
                            <StatusBadge status="Overdue" tone="warning" />
                          )}
                          <StatusBadge status={proposal.outcome} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4">
                      <EmptyState size="sm" title="No proposals recorded" />
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <OpportunityFormDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            opportunity={opportunity}
          />
          <ChangeStatusDialog
            open={statusOpen}
            onOpenChange={setStatusOpen}
            opportunity={opportunity}
          />
          <TransferToBiddingDialog
            open={transferOpen}
            onOpenChange={setTransferOpen}
            opportunity={opportunity}
          />
          <TaskFormDialog
            open={taskOpen}
            onOpenChange={setTaskOpen}
            links={{ opportunity: opportunity.id, company: opportunity.company }}
            contextLabel={opportunity.name}
          />
          <ProposalFormDialog
            open={proposalOpen}
            onOpenChange={setProposalOpen}
            defaultOpportunityId={opportunity.id}
          />
        </>
      )}
    </DetailPageShell>
  )
}
