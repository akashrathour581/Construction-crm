import { FolderKanban, Plus } from 'lucide-react'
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
import { Progress } from '@/components/ui/progress'
import { ProjectFormDialog } from '@/features/bidding/components/BiddingFormDialogs'
import { useArchiveProject, useProjectsQuery } from '@/features/bidding/hooks/useBidding'
import { useTableState } from '@/hooks/useTableState'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { usePermission } from '@/store/hooks'
import { PROJECT_STATUSES } from '@/types'
import type { BiddingProject } from '@/types'
import { daysBetween, formatDate } from '@/utils/format'

const FILTER_KEYS = ['status']

export default function ProjectListPage() {
  const navigate = useNavigate()
  const state = useTableState({
    tableId: 'projects',
    defaultOrdering: '-bidDueDate',
    filterKeys: FILTER_KEYS,
  })

  const query = useProjectsQuery(state.params)
  const archiveMutation = useArchiveProject()

  const canCreate = usePermission('projects', 'create')
  const canEdit = usePermission('projects', 'edit')
  const canArchive = usePermission('projects', 'archive')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<BiddingProject | null>(null)
  const [pendingArchive, setPendingArchive] = useState<BiddingProject | null>(null)

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const columns: Array<DataTableColumn<BiddingProject>> = [
    {
      key: 'name',
      header: 'Project',
      sortKey: 'name',
      primary: true,
      hideable: false,
      cell: (project) => (
        <div className="flex min-w-0 items-center gap-2">
          <span className="min-w-0">
            <span className="block truncate font-medium">{project.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {[project.projectNumber, project.clientName].filter(Boolean).join(' · ') ||
                'No client set'}
            </span>
          </span>
          {project.transferredFromCrm && (
            <Badge variant="muted" className="shrink-0">
              From CRM
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'bidDueDate',
      header: 'Bid due',
      sortKey: 'bidDueDate',
      cell: (project) => {
        if (!project.bidDueDate) return <span className="text-muted-foreground">—</span>
        const days = daysBetween(new Date(), project.bidDueDate)
        const isLive = project.status === 'Bidding'
        return (
          <span
            className={cn(
              'tabular-nums',
              isLive && days < 0 && 'font-medium text-destructive',
              isLive && days >= 0 && days <= 7 && 'font-medium text-warning',
              (!isLive || days > 7) && 'text-muted-foreground',
            )}
          >
            {formatDate(project.bidDueDate)}
          </span>
        )
      },
    },
    {
      key: 'coverage',
      header: 'Bid coverage',
      cell: (project) => {
        const percent =
          project.bidderCount > 0
            ? Math.round((project.bidsReceived / project.bidderCount) * 100)
            : 0
        return (
          <div className="flex min-w-28 items-center gap-2">
            <Progress value={percent} className="w-16" />
            <span className="text-xs text-muted-foreground tabular-nums">
              {project.bidsReceived}/{project.bidderCount}
            </span>
          </div>
        )
      },
    },
    {
      key: 'packages',
      header: 'Packages',
      align: 'right',
      hideOnMobile: true,
      cell: (project) => <span className="tabular-nums">{project.packageCount}</span>,
    },
    {
      key: 'preconOwner',
      header: 'Precon owner',
      hideOnMobile: true,
      cell: (project) => <UserAvatar user={project.preconOwner} size="xs" showName />,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      cell: (project) => <StatusBadge status={project.status} />,
    },
  ]

  return (
    <>
      <ListPageShell
        tableId="projects"
        title="Bidding projects"
        description="Jobs being bid. Packages and subcontractor outreach hang off each one."
        actions={
          canCreate && (
            <Button onClick={openCreate}>
              <Plus />
              New project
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
        getRowId={(project) => project.id}
        onRowClick={(project) => navigate(paths.project(project.id))}
        searchPlaceholder="Search projects, numbers or clients…"
        filters={
          <FilterSelect
            label="Status"
            value={state.filters.status}
            onChange={(value) => state.setFilter('status', value)}
            options={PROJECT_STATUSES}
          />
        }
        rowActions={(project) => (
          <RowActions
            viewTo={paths.project(project.id)}
            onEdit={() => {
              setEditing(project)
              setFormOpen(true)
            }}
            onDelete={() => setPendingArchive(project)}
            canEdit={canEdit}
            canDelete={canArchive}
          />
        )}
        emptyState={
          <EmptyState
            icon={FolderKanban}
            title="No bidding projects yet"
            description="Add one by hand, or transfer a pursuit from the CRM."
            action={
              canCreate && (
                <Button onClick={openCreate}>
                  <Plus />
                  New project
                </Button>
              )
            }
          />
        }
      />

      <ProjectFormDialog open={formOpen} onOpenChange={setFormOpen} project={editing} />

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        onOpenChange={(open) => !open && setPendingArchive(null)}
        onConfirm={async () => {
          if (!pendingArchive) return
          await archiveMutation.mutateAsync({ id: pendingArchive.id })
          setPendingArchive(null)
        }}
        title={`Archive ${pendingArchive?.name}?`}
        description="Packages, bidders and their outreach history are kept and can be restored."
        confirmLabel="Archive project"
        destructive
        isPending={archiveMutation.isPending}
      />
    </>
  )
}
