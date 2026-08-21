import { Building2, Contact as ContactIcon, Mail, Phone, Users } from 'lucide-react'
import { useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router-dom'

import { DataTable } from '@/components/common/DataTable/DataTable'
import { DataTablePagination } from '@/components/common/DataTable/DataTablePagination'
import { DataTableToolbar } from '@/components/common/DataTable/DataTableToolbar'
import type { DataTableColumn } from '@/components/common/DataTable/types'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { useDirectoryQuery } from '@/features/directory/hooks/useDirectory'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useTableState } from '@/hooks/useTableState'
import { cn } from '@/lib/utils'
import { DIRECTORY_KIND_LABELS, DIRECTORY_KINDS } from '@/types'
import type { DirectoryEntry, DirectoryKind } from '@/types'

const KIND_ICONS: Record<DirectoryKind, ComponentType<{ className?: string }>> = {
  company: Building2,
  contact: ContactIcon,
}

/**
 * The one shared directory (Module 2.2).
 *
 * Companies and contacts in a single searchable list, so nobody has to guess which of
 * two address books a name is in. Rows link back to the record's own detail page.
 */
export default function DirectoryPage() {
  useDocumentTitle('Directory')

  const navigate = useNavigate()
  const state = useTableState({ tableId: 'directory', defaultOrdering: 'name' })
  const [selectedKinds, setSelectedKinds] = useState<DirectoryKind[]>([])

  const query = useDirectoryQuery({
    search: state.params.search,
    page: state.page,
    pageSize: state.pageSize,
    kinds: selectedKinds,
  })

  const toggleKind = (kind: DirectoryKind) => {
    setSelectedKinds((current) =>
      current.includes(kind) ? current.filter((item) => item !== kind) : [...current, kind],
    )
    state.setPage(1)
  }

  const columns: Array<DataTableColumn<DirectoryEntry>> = [
    {
      key: 'name',
      header: 'Name',
      primary: true,
      hideable: false,
      cell: (entry) => {
        const Icon = KIND_ICONS[entry.kind]
        return (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="size-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{entry.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {entry.organisation ? `${entry.subtitle} · ${entry.organisation}` : entry.subtitle}
              </span>
            </span>
          </div>
        )
      },
    },
    {
      key: 'kind',
      header: 'Record type',
      cell: (entry) => <Badge variant="muted">{DIRECTORY_KIND_LABELS[entry.kind]}</Badge>,
    },
    {
      key: 'email',
      header: 'Email',
      cell: (entry) =>
        entry.email ? (
          <a
            href={`mailto:${entry.email}`}
            onClick={(event) => event.stopPropagation()}
            className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground hover:text-primary"
          >
            <Mail className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{entry.email}</span>
          </a>
        ) : (
          '—'
        ),
    },
    {
      key: 'phone',
      header: 'Phone',
      hideOnMobile: true,
      cell: (entry) =>
        entry.phone ? (
          <a
            href={`tel:${entry.phone}`}
            onClick={(event) => event.stopPropagation()}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-primary"
          >
            <Phone className="size-3.5" aria-hidden="true" />
            {entry.phone}
          </a>
        ) : (
          '—'
        ),
    },
    {
      key: 'location',
      header: 'Location',
      hideOnMobile: true,
      cell: (entry) => <span className="text-muted-foreground">{entry.location || '—'}</span>,
    },
    { key: 'status', header: 'Status', cell: (entry) => <StatusBadge status={entry.status} /> },
  ]

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Directory"
        description="One address book for the whole business — the same records drive the sales CRM and bid follow-up."
      />

      <div
        role="group"
        aria-label="Filter by record type"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin"
      >
        {DIRECTORY_KINDS.map((kind) => {
          const Icon = KIND_ICONS[kind]
          const isActive = selectedKinds.includes(kind)
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={isActive}
              onClick={() => toggleKind(kind)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                isActive
                  ? 'border-primary bg-accent text-accent-foreground'
                  : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-3.5" />
              {DIRECTORY_KIND_LABELS[kind]}s
            </button>
          )
        })}
      </div>

      <Card className="overflow-hidden">
        <DataTableToolbar
          state={state}
          columns={columns}
          searchPlaceholder="Search people and organisations…"
        />
        <DataTable
          tableId="directory"
          state={state}
          columns={columns}
          rows={query.data?.results ?? []}
          getRowId={(entry) => entry.id}
          onRowClick={(entry) => navigate(entry.href)}
          isLoading={query.isPending}
          isFetching={query.isFetching}
          isError={query.isError}
          error={query.error}
          onRetry={() => query.refetch()}
          caption="Shared directory records"
          emptyState={
            <EmptyState
              icon={Users}
              title="No directory records match"
              description="Try a different search term or clear the record-type filters."
            />
          }
        />
        <DataTablePagination page={query.data} state={state} />
      </Card>
    </div>
  )
}
