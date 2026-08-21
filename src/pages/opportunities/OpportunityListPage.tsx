import { AlertCircle, Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import type { DataTableColumn } from '@/components/common/DataTable'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterSelect } from '@/components/common/FilterSelect'
import { ListPageShell } from '@/components/common/ListPageShell'
import { RowActions } from '@/components/common/RowActions'
import { StatusBadge } from '@/components/common/StatusBadge'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { OpportunityFormDialog } from '@/features/crm/components/OpportunityFormDialog'
import { useArchiveOpportunity, useOpportunitiesQuery } from '@/features/crm/hooks/useCrm'
import { useTableState } from '@/hooks/useTableState'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useCanViewFinancials, usePermission } from '@/store/hooks'
import { OPPORTUNITY_STATUSES, PRIORITIES } from '@/types'
import type { Opportunity } from '@/types'
import { formatCompactCurrency, formatDate, formatRelative } from '@/utils/format'

const FILTER_KEYS = ['status', 'priority', 'needsFollowUp']

export default function OpportunityListPage() {
  const navigate = useNavigate()
  const canSeeMoney = useCanViewFinancials()

  const state = useTableState({
    tableId: 'opportunities',
    defaultOrdering: '-createdAt',
    filterKeys: FILTER_KEYS,
  })

  const query = useOpportunitiesQuery(state.params)
  const archiveMutation = useArchiveOpportunity()

  const canCreate = usePermission('opportunities', 'create')
  const canEdit = usePermission('opportunities', 'edit')
  const canArchive = usePermission('opportunities', 'archive')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Opportunity | null>(null)
  const [pendingArchive, setPendingArchive] = useState<Opportunity | null>(null)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const columns: Array<DataTableColumn<Opportunity>> = [
    {
      key: 'name',
      header: 'Opportunity',
      sortKey: 'name',
      primary: true,
      hideable: false,
      cell: (opportunity) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{opportunity.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {opportunity.companyName}
            </span>
          </span>
          {/* Business rule 25.1 — an open pursuit with nothing scheduled. */}
          {opportunity.needsFollowUp && (
            <Badge variant="outline" className="shrink-0 border-warning/40 text-warning">
              <AlertCircle />
              No follow-up
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      cell: (opportunity) => <StatusBadge status={opportunity.status} />,
    },
    ...(canSeeMoney
      ? [
          {
            key: 'estimatedValue',
            header: 'Value',
            sortKey: 'estimatedValue',
            align: 'right' as const,
            cell: (opportunity: Opportunity) => (
              <span className="font-medium tabular-nums">
                {opportunity.estimatedValue
                  ? formatCompactCurrency(Number(opportunity.estimatedValue))
                  : '—'}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'bidDueDate',
      header: 'Bid due',
      sortKey: 'bidDueDate',
      cell: (opportunity) => (
        <span className="tabular-nums text-muted-foreground">
          {opportunity.bidDueDate ? formatDate(opportunity.bidDueDate) : '—'}
        </span>
      ),
    },
    {
      key: 'nextFollowUp',
      header: 'Next follow-up',
      cell: (opportunity) => (
        <span
          className={cn(
            'tabular-nums',
            opportunity.needsFollowUp ? 'text-warning' : 'text-muted-foreground',
          )}
        >
          {opportunity.nextFollowUpDate
            ? formatDate(opportunity.nextFollowUpDate)
            : 'Not scheduled'}
        </span>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortKey: 'priority',
      hideOnMobile: true,
      cell: (opportunity) => <StatusBadge status={opportunity.priority} />,
    },
    {
      key: 'assignedTo',
      header: 'Owner',
      hideOnMobile: true,
      cell: (opportunity) => <UserAvatar user={opportunity.assignedTo} size="xs" showName />,
    },
    {
      key: 'lastInteraction',
      header: 'Last contact',
      sortKey: 'lastInteractionAt',
      cell: (opportunity) => (
        <span className="text-muted-foreground">
          {opportunity.lastInteractionAt
            ? formatRelative(opportunity.lastInteractionAt)
            : 'Never'}
        </span>
      ),
    },
  ]

  return (
    <>
      <ListPageShell
        tableId="opportunities"
        title="Opportunities"
        description="The bid log — every pursuit from first lead through to award."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus />
              New opportunity
            </Button>
          )
        }
        state={state}
        columns={columns}
        page={query.data}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        getRowId={(opportunity) => opportunity.id}
        onRowClick={(opportunity) => navigate(paths.opportunity(opportunity.id))}
        searchPlaceholder="Search opportunities, companies or locations…"
        filters={
          <>
            <FilterSelect
              label="Status"
              value={state.filters.status}
              onChange={(value) => state.setFilter('status', value)}
              options={OPPORTUNITY_STATUSES}
            />
            <FilterSelect
              label="Priority"
              value={state.filters.priority}
              onChange={(value) => state.setFilter('priority', value)}
              options={PRIORITIES}
            />
            <FilterSelect
              label="Follow-up"
              value={state.filters.needsFollowUp}
              onChange={(value) => state.setFilter('needsFollowUp', value)}
              options={[{ value: 'true', label: 'Missing a follow-up' }]}
              allLabel="Any"
            />
          </>
        }
        rowActions={(opportunity) => (
          <RowActions
            viewTo={paths.opportunity(opportunity.id)}
            onEdit={() => {
              setEditing(opportunity)
              setFormOpen(true)
            }}
            onDelete={() => setPendingArchive(opportunity)}
            canEdit={canEdit}
            canDelete={canArchive}
          />
        )}
        emptyState={
          <EmptyState
            icon={Target}
            title="No opportunities match"
            description="Create a pursuit to start tracking it through the bid log."
            action={
              canCreate && (
                <Button onClick={openCreate}>
                  <Plus />
                  New opportunity
                </Button>
              )
            }
          />
        }
      />

      <OpportunityFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        opportunity={editing}
      />

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        onOpenChange={(open) => !open && setPendingArchive(null)}
        onConfirm={async () => {
          if (!pendingArchive) return
          await archiveMutation.mutateAsync({ id: pendingArchive.id })
          setPendingArchive(null)
        }}
        title={`Archive ${pendingArchive?.name}?`}
        description="The pursuit and its timeline are kept and can be restored. Consider setting the status to Lost or No Bid instead."
        confirmLabel="Archive opportunity"
        destructive
        isPending={archiveMutation.isPending}
      />
    </>
  )
}
