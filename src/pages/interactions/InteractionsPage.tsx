import { MessageSquare, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import type { DataTableColumn } from '@/components/common/DataTable'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterSelect } from '@/components/common/FilterSelect'
import { ListPageShell } from '@/components/common/ListPageShell'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InteractionFormDialog } from '@/features/crm/components/InteractionFormDialog'
import { useInteractionsQuery } from '@/features/crm/hooks/useCrm'
import { useUserOptions } from '@/features/users/hooks/useUsers'
import { useTableState } from '@/hooks/useTableState'
import { paths } from '@/routes/paths'
import { usePermission } from '@/store/hooks'
import { INTERACTION_TYPES } from '@/types'
import type { Interaction } from '@/types'
import { formatDateTime, formatRelative } from '@/utils/format'

const FILTER_KEYS = ['interactionType', 'loggedBy']

/**
 * Module 2.4 — the workspace-wide interaction log.
 *
 * A table rather than a timeline here, because the question on this page is "find me
 * that call" rather than "what happened on this record".
 */
export default function InteractionsPage() {
  const navigate = useNavigate()
  const state = useTableState({
    tableId: 'interactions',
    defaultOrdering: '-occurredAt',
    filterKeys: FILTER_KEYS,
  })

  const query = useInteractionsQuery(state.params)
  const { data: userOptions = [] } = useUserOptions()
  const canLog = usePermission('interactions', 'create')

  const [formOpen, setFormOpen] = useState(false)

  const openRecord = (interaction: Interaction) => {
    if (interaction.opportunity) navigate(paths.opportunity(interaction.opportunity))
    else if (interaction.contact) navigate(paths.contact(interaction.contact))
    else if (interaction.company) navigate(paths.company(interaction.company))
    else if (interaction.bidder) navigate(paths.bidder(interaction.bidder))
  }

  const columns: Array<DataTableColumn<Interaction>> = [
    {
      key: 'subject',
      header: 'Interaction',
      sortKey: 'subject',
      primary: true,
      hideable: false,
      cell: (interaction) => (
        <div className="min-w-0">
          <span className="block truncate font-medium">{interaction.subject}</span>
          {interaction.notes && (
            <span className="block truncate text-xs text-muted-foreground">
              {interaction.notes}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'interactionType',
      header: 'Type',
      sortKey: 'interactionType',
      cell: (interaction) => <Badge variant="muted">{interaction.interactionType}</Badge>,
    },
    {
      key: 'related',
      header: 'Related to',
      cell: (interaction) => {
        if (interaction.opportunity) {
          return (
            <Link
              to={paths.opportunity(interaction.opportunity)}
              onClick={(event) => event.stopPropagation()}
              className="truncate hover:text-primary hover:underline"
            >
              {interaction.opportunityName}
            </Link>
          )
        }
        if (interaction.company) {
          return (
            <Link
              to={paths.company(interaction.company)}
              onClick={(event) => event.stopPropagation()}
              className="truncate hover:text-primary hover:underline"
            >
              {interaction.companyName}
            </Link>
          )
        }
        return <span className="text-muted-foreground">{interaction.relatedLabel || '—'}</span>
      },
    },
    {
      key: 'loggedBy',
      header: 'Logged by',
      hideOnMobile: true,
      cell: (interaction) => <UserAvatar user={interaction.loggedBy} size="xs" showName />,
    },
    {
      key: 'occurredAt',
      header: 'When',
      sortKey: 'occurredAt',
      cell: (interaction) => (
        <span className="text-muted-foreground" title={formatDateTime(interaction.occurredAt)}>
          {formatRelative(interaction.occurredAt)}
        </span>
      ),
    },
  ]

  return (
    <>
      <ListPageShell
        tableId="interactions"
        title="Interactions"
        description="Every call, email, meeting and note logged across the workspace."
        actions={
          canLog && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus />
              Log interaction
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
        getRowId={(interaction) => interaction.id}
        onRowClick={openRecord}
        searchPlaceholder="Search subjects and notes…"
        filters={
          <>
            <FilterSelect
              label="Type"
              value={state.filters.interactionType}
              onChange={(value) => state.setFilter('interactionType', value)}
              options={INTERACTION_TYPES}
            />
            <FilterSelect
              label="User"
              value={state.filters.loggedBy}
              onChange={(value) => state.setFilter('loggedBy', value)}
              options={userOptions}
              allLabel="Everyone"
            />
          </>
        }
        emptyState={
          <EmptyState
            icon={MessageSquare}
            title="No interactions match"
            description="Log activity from any company, contact, opportunity or bidder."
            action={
              canLog && (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus />
                  Log interaction
                </Button>
              )
            }
          />
        }
      />

      {/*
        A standalone log needs a record to attach to, so this opens with no prefilled
        links and the dialog's own validation requires the user to pick one.
      */}
      <InteractionFormDialog open={formOpen} onOpenChange={setFormOpen} links={{}} />
    </>
  )
}
