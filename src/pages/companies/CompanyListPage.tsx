import { Building2, HardHat, Plus } from 'lucide-react'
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
import { CompanyFormDialog } from '@/features/directory/components/CompanyFormDialog'
import { useArchiveCompany, useCompaniesQuery } from '@/features/directory/hooks/useDirectory'
import { useTableState } from '@/hooks/useTableState'
import { paths } from '@/routes/paths'
import { usePermission } from '@/store/hooks'
import { BID_PARTY_TYPES, COMPANY_TYPES, RELATIONSHIPS } from '@/types'
import type { Company, CompanyType } from '@/types'
import { formatRelative } from '@/utils/format'

const FILTER_KEYS = ['companyType', 'relationship', 'isActive']

interface CompanyListPageProps {
  /**
   * When set, the page shows only bid parties — this is what "Subcontractors" in the Bid
   * Follow-up nav is (Module 15), rather than a separate directory.
   */
  bidPartiesOnly?: boolean
}

export default function CompanyListPage({ bidPartiesOnly = false }: CompanyListPageProps) {
  const navigate = useNavigate()
  const state = useTableState({
    tableId: bidPartiesOnly ? 'bid-companies' : 'companies',
    defaultOrdering: 'name',
    filterKeys: FILTER_KEYS,
  })

  const query = useCompaniesQuery({
    ...state.params,
    filters: {
      ...state.params.filters,
      ...(bidPartiesOnly ? { companyType__in: BID_PARTY_TYPES.join(',') } : {}),
    },
  })
  const archiveMutation = useArchiveCompany()

  const canCreate = usePermission('companies', 'create')
  const canEdit = usePermission('companies', 'edit')
  const canArchive = usePermission('companies', 'archive')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Company | null>(null)
  const [pendingArchive, setPendingArchive] = useState<Company | null>(null)

  const defaultType: CompanyType = bidPartiesOnly ? 'Subcontractor' : 'Client'

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const columns: Array<DataTableColumn<Company>> = [
    {
      key: 'name',
      header: 'Company',
      sortKey: 'name',
      primary: true,
      hideable: false,
      cell: (company) => (
        <div className="min-w-0">
          <span className="block truncate font-medium">{company.name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {company.location || 'No location'}
          </span>
        </div>
      ),
    },
    {
      key: 'companyType',
      header: 'Type',
      sortKey: 'companyType',
      cell: (company) => company.companyType,
    },
    {
      key: 'trades',
      header: 'Trades',
      hideOnMobile: true,
      cell: (company) =>
        company.trades.length > 0 ? (
          <span className="flex flex-wrap gap-1">
            {company.trades.slice(0, 2).map((trade) => (
              <Badge key={trade.id} variant="muted">
                {trade.name}
              </Badge>
            ))}
            {company.trades.length > 2 && (
              <Badge variant="muted">+{company.trades.length - 2}</Badge>
            )}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'primaryContact',
      header: 'Primary contact',
      cell: (company) => company.primaryContact?.fullName ?? '—',
    },
    {
      key: 'owner',
      header: 'Owner',
      hideOnMobile: true,
      cell: (company) => <UserAvatar user={company.owner} size="xs" showName />,
    },
    {
      key: 'lastInteraction',
      header: 'Last contact',
      sortKey: 'lastInteractionAt',
      cell: (company) => (
        <span className="text-muted-foreground">
          {company.lastInteractionAt ? formatRelative(company.lastInteractionAt) : 'Never'}
        </span>
      ),
    },
    {
      key: 'relationship',
      header: 'Relationship',
      sortKey: 'relationship',
      cell: (company) => <StatusBadge status={company.relationship} />,
    },
  ]

  return (
    <>
      <ListPageShell
        tableId={bidPartiesOnly ? 'bid-companies' : 'companies'}
        title={bidPartiesOnly ? 'Subcontractors & suppliers' : 'Companies'}
        description={
          bidPartiesOnly
            ? 'The same directory, filtered to companies that can be invited to bid.'
            : 'Every organisation in the shared directory — clients, owners, design partners and trade partners.'
        }
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus />
              {bidPartiesOnly ? 'New subcontractor' : 'New company'}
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
        getRowId={(company) => company.id}
        onRowClick={(company) => navigate(paths.company(company.id))}
        searchPlaceholder="Search companies, cities, emails…"
        filters={
          <>
            {!bidPartiesOnly && (
              <FilterSelect
                label="Type"
                value={state.filters.companyType}
                onChange={(value) => state.setFilter('companyType', value)}
                options={COMPANY_TYPES}
              />
            )}
            <FilterSelect
              label="Relationship"
              value={state.filters.relationship}
              onChange={(value) => state.setFilter('relationship', value)}
              options={RELATIONSHIPS}
            />
            <FilterSelect
              label="Active"
              value={state.filters.isActive}
              onChange={(value) => state.setFilter('isActive', value)}
              options={[
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              allLabel="Any"
            />
          </>
        }
        rowActions={(company) => (
          <RowActions
            viewTo={paths.company(company.id)}
            onEdit={() => {
              setEditing(company)
              setFormOpen(true)
            }}
            onDelete={() => setPendingArchive(company)}
            canEdit={canEdit}
            canDelete={canArchive}
          />
        )}
        emptyState={
          <EmptyState
            icon={bidPartiesOnly ? HardHat : Building2}
            title="No companies match"
            description="Add the first organisation to start building the shared directory."
            action={
              canCreate && (
                <Button onClick={openCreate}>
                  <Plus />
                  New company
                </Button>
              )
            }
          />
        }
      />

      <CompanyFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        company={editing}
        defaultType={defaultType}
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
        description="The record and its history are kept and can be restored. It disappears from lists and pickers."
        confirmLabel="Archive company"
        destructive
        isPending={archiveMutation.isPending}
      />
    </>
  )
}
