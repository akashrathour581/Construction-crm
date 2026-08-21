import { Contact as ContactIcon, Mail, Phone, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import type { DataTableColumn } from '@/components/common/DataTable'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterSelect } from '@/components/common/FilterSelect'
import { ListPageShell } from '@/components/common/ListPageShell'
import { RowActions } from '@/components/common/RowActions'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ContactFormDialog } from '@/features/directory/components/ContactFormDialog'
import { useArchiveContact, useContactsQuery } from '@/features/directory/hooks/useDirectory'
import { useTableState } from '@/hooks/useTableState'
import { paths } from '@/routes/paths'
import { usePermission } from '@/store/hooks'
import type { Contact } from '@/types'
import { formatRelative } from '@/utils/format'

const FILTER_KEYS = ['isActive', 'isPrimary']

export default function ContactListPage() {
  const navigate = useNavigate()
  const state = useTableState({
    tableId: 'contacts',
    defaultOrdering: 'firstName',
    filterKeys: FILTER_KEYS,
  })

  const query = useContactsQuery(state.params)
  const archiveMutation = useArchiveContact()

  const canCreate = usePermission('contacts', 'create')
  const canEdit = usePermission('contacts', 'edit')
  const canArchive = usePermission('contacts', 'archive')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Contact | null>(null)
  const [pendingArchive, setPendingArchive] = useState<Contact | null>(null)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const columns: Array<DataTableColumn<Contact>> = [
    {
      key: 'name',
      header: 'Contact',
      sortKey: 'firstName',
      primary: true,
      hideable: false,
      cell: (contact) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{contact.fullName}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {contact.jobTitle || 'No title'}
            </span>
          </span>
          {contact.isPrimary && (
            <Badge variant="muted" className="shrink-0">
              Primary
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      cell: (contact) => (
        <Link
          to={paths.company(contact.company)}
          onClick={(event) => event.stopPropagation()}
          className="truncate hover:text-primary hover:underline"
        >
          {contact.companyName}
        </Link>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      cell: (contact) =>
        contact.email ? (
          <a
            href={`mailto:${contact.email}`}
            onClick={(event) => event.stopPropagation()}
            className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground hover:text-primary"
          >
            <Mail className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{contact.email}</span>
          </a>
        ) : (
          '—'
        ),
    },
    {
      key: 'phone',
      header: 'Phone',
      hideOnMobile: true,
      cell: (contact) => {
        const number = contact.phone || contact.mobile
        return number ? (
          <a
            href={`tel:${number}`}
            onClick={(event) => event.stopPropagation()}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary"
          >
            <Phone className="size-3.5" aria-hidden="true" />
            {number}
          </a>
        ) : (
          '—'
        )
      },
    },
    {
      key: 'lastInteraction',
      header: 'Last contact',
      sortKey: 'lastInteractionAt',
      cell: (contact) => (
        <span className="text-muted-foreground">
          {contact.lastInteractionAt ? formatRelative(contact.lastInteractionAt) : 'Never'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      cell: (contact) => <StatusBadge status={contact.isActive ? 'Active' : 'Inactive'} />,
    },
  ]

  return (
    <>
      <ListPageShell
        tableId="contacts"
        title="Contacts"
        description="People across every company in the shared directory."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus />
              New contact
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
        getRowId={(contact) => contact.id}
        onRowClick={(contact) => navigate(paths.contact(contact.id))}
        searchPlaceholder="Search by name, email or company…"
        filters={
          <>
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
            <FilterSelect
              label="Primary"
              value={state.filters.isPrimary}
              onChange={(value) => state.setFilter('isPrimary', value)}
              options={[
                { value: 'true', label: 'Primary only' },
                { value: 'false', label: 'Not primary' },
              ]}
              allLabel="Any"
            />
          </>
        }
        rowActions={(contact) => (
          <RowActions
            viewTo={paths.contact(contact.id)}
            onEdit={() => {
              setEditing(contact)
              setFormOpen(true)
            }}
            onDelete={() => setPendingArchive(contact)}
            canEdit={canEdit}
            canDelete={canArchive}
          />
        )}
        emptyState={
          <EmptyState
            icon={ContactIcon}
            title="No contacts match"
            description="Add the people you deal with at each company."
            action={
              canCreate && (
                <Button onClick={openCreate}>
                  <Plus />
                  New contact
                </Button>
              )
            }
          />
        }
      />

      <ContactFormDialog open={formOpen} onOpenChange={setFormOpen} contact={editing} />

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        onOpenChange={(open) => !open && setPendingArchive(null)}
        onConfirm={async () => {
          if (!pendingArchive) return
          await archiveMutation.mutateAsync({ id: pendingArchive.id })
          setPendingArchive(null)
        }}
        title={`Archive ${pendingArchive?.fullName}?`}
        description="Their interaction history stays on the company timeline and the record can be restored."
        confirmLabel="Archive contact"
        destructive
        isPending={archiveMutation.isPending}
      />
    </>
  )
}
