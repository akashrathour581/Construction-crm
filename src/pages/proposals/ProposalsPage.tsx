import { AlertTriangle, FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import type { DataTableColumn } from '@/components/common/DataTable'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterSelect } from '@/components/common/FilterSelect'
import { ListPageShell } from '@/components/common/ListPageShell'
import { RowActions } from '@/components/common/RowActions'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProposalFormDialog } from '@/features/crm/components/ProposalFormDialog'
import { useProposalsQuery } from '@/features/crm/hooks/useCrm'
import { useTableState } from '@/hooks/useTableState'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useCanViewFinancials, usePermission } from '@/store/hooks'
import { PROPOSAL_OUTCOMES } from '@/types'
import type { Proposal } from '@/types'
import { formatCurrency, formatDate } from '@/utils/format'

const FILTER_KEYS = ['outcome', 'aging']

/** Module 5 — proposal tracking with aging (business rule 25.2). */
export default function ProposalsPage() {
  const navigate = useNavigate()
  const canSeeMoney = useCanViewFinancials()

  const state = useTableState({
    tableId: 'proposals',
    defaultOrdering: '-sentDate',
    filterKeys: FILTER_KEYS,
  })

  const query = useProposalsQuery(state.params)
  const canCreate = usePermission('proposals', 'create')
  const canEdit = usePermission('proposals', 'edit')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Proposal | null>(null)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const columns: Array<DataTableColumn<Proposal>> = [
    {
      key: 'opportunity',
      header: 'Opportunity',
      primary: true,
      hideable: false,
      cell: (proposal) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{proposal.opportunityName}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {proposal.companyName}
            </span>
          </span>
          {proposal.isAging && (
            <Badge variant="outline" className="shrink-0 border-warning/40 text-warning">
              <AlertTriangle />
              Aging
            </Badge>
          )}
        </div>
      ),
    },
    ...(canSeeMoney
      ? [
          {
            key: 'amount',
            header: 'Amount',
            sortKey: 'amount',
            align: 'right' as const,
            cell: (proposal: Proposal) => (
              <span className="font-medium tabular-nums">
                {proposal.amount ? formatCurrency(Number(proposal.amount)) : '—'}
              </span>
            ),
          },
        ]
      : []),
    {
      key: 'sentDate',
      header: 'Sent',
      sortKey: 'sentDate',
      cell: (proposal) => (
        <span className="tabular-nums text-muted-foreground">
          {formatDate(proposal.sentDate)}
        </span>
      ),
    },
    {
      key: 'age',
      header: 'Age',
      cell: (proposal) => (
        <span
          className={cn(
            'tabular-nums',
            proposal.isAging ? 'font-medium text-warning' : 'text-muted-foreground',
          )}
        >
          {proposal.ageInDays} day{proposal.ageInDays === 1 ? '' : 's'}
        </span>
      ),
    },
    {
      key: 'decidedOn',
      header: 'Decided',
      hideOnMobile: true,
      cell: (proposal) => (
        <span className="text-muted-foreground">
          {proposal.decidedOn ? formatDate(proposal.decidedOn) : '—'}
        </span>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      sortKey: 'outcome',
      cell: (proposal) => <StatusBadge status={proposal.outcome} />,
    },
  ]

  return (
    <>
      <ListPageShell
        tableId="proposals"
        title="Proposals"
        description="Numbers sent to clients, and how long they have been sitting."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus />
              Record proposal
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
        getRowId={(proposal) => proposal.id}
        onRowClick={(proposal) => navigate(paths.opportunity(proposal.opportunity))}
        searchPlaceholder="Search by opportunity or client…"
        filters={
          <>
            <FilterSelect
              label="Outcome"
              value={state.filters.outcome}
              onChange={(value) => state.setFilter('outcome', value)}
              options={PROPOSAL_OUTCOMES}
            />
            <FilterSelect
              label="Aging"
              value={state.filters.aging}
              onChange={(value) => state.setFilter('aging', value)}
              options={[{ value: 'true', label: 'Aging only' }]}
              allLabel="Any"
            />
          </>
        }
        rowActions={(proposal) => (
          <RowActions
            viewTo={paths.opportunity(proposal.opportunity)}
            onEdit={() => {
              setEditing(proposal)
              setFormOpen(true)
            }}
            canEdit={canEdit}
            canDelete={false}
          />
        )}
        emptyState={
          <EmptyState
            icon={FileText}
            title="No proposals match"
            description="Record a proposal from an opportunity to start tracking its age."
            action={
              canCreate && (
                <Button onClick={openCreate}>
                  <Plus />
                  Record proposal
                </Button>
              )
            }
          />
        }
      />

      <ProposalFormDialog open={formOpen} onOpenChange={setFormOpen} proposal={editing} />
    </>
  )
}
