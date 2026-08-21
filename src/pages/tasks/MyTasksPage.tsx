import { CalendarClock, Check, ListChecks, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import type { DataTableColumn } from '@/components/common/DataTable'
import { EmptyState } from '@/components/common/EmptyState'
import { FilterSelect } from '@/components/common/FilterSelect'
import { ListPageShell } from '@/components/common/ListPageShell'
import { RowActions } from '@/components/common/RowActions'
import { StatusBadge } from '@/components/common/StatusBadge'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import {
  CompleteTaskDialog,
  RescheduleTaskDialog,
  TaskFormDialog,
} from '@/features/crm/components/TaskDialogs'
import { useTaskCountsQuery, useTasksQuery } from '@/features/crm/hooks/useCrm'
import { useTableState } from '@/hooks/useTableState'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useCanViewTeam, usePermission } from '@/store/hooks'
import { PRIORITIES, TASK_TYPES } from '@/types'
import type { Task, TaskBucket } from '@/types'
import { formatDate, formatRelative } from '@/utils/format'

const FILTER_KEYS = ['bucket', 'priority', 'taskType', 'module', 'scope']

const BUCKETS: Array<{ value: TaskBucket; label: string }> = [
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Due today' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'open', label: 'All open' },
  { value: 'completed', label: 'Completed' },
]

const MODULES = [
  { value: 'CRM', label: 'Sales CRM' },
  { value: 'Bid Follow-Up', label: 'Bid Follow-Up' },
]

/**
 * Module 4 — the unified task centre.
 *
 * CRM chasing and bid follow-ups are one list because the user's question is the same:
 * what do I have to do today?
 */
export default function MyTasksPage() {
  const navigate = useNavigate()
  const canViewTeam = useCanViewTeam()
  const canCreate = usePermission('tasks', 'create')
  const canEdit = usePermission('tasks', 'edit')

  const state = useTableState({
    tableId: 'tasks',
    defaultOrdering: 'dueDate',
    filterKeys: FILTER_KEYS,
  })

  const scope = (state.filters.scope as 'mine' | 'team') ?? 'mine'
  const query = useTasksQuery({ ...state.params, filters: { ...state.params.filters, scope } })
  const { data: counts } = useTaskCountsQuery(scope)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [completing, setCompleting] = useState<Task | null>(null)
  const [rescheduling, setRescheduling] = useState<Task | null>(null)

  const activeBucket = state.filters.bucket

  const columns: Array<DataTableColumn<Task>> = [
    {
      key: 'title',
      header: 'Task',
      sortKey: 'title',
      primary: true,
      hideable: false,
      cell: (task) => (
        <div className="min-w-0">
          <span className="block truncate font-medium">{task.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {task.relatedLabel || 'No linked record'}
          </span>
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due',
      sortKey: 'dueDate',
      cell: (task) => (
        <span
          className={cn(
            'tabular-nums',
            task.isOverdue ? 'font-medium text-destructive' : 'text-muted-foreground',
          )}
        >
          {task.isOverdue ? 'Overdue' : formatRelative(task.dueDate)}
          <span className="block text-xs text-muted-foreground">
            {formatDate(task.dueDate)}
            {task.dueTime ? ` · ${task.dueTime.slice(0, 5)}` : ''}
          </span>
        </span>
      ),
    },
    {
      key: 'module',
      header: 'Module',
      sortKey: 'module',
      cell: (task) => <Badge variant="muted">{task.module}</Badge>,
    },
    { key: 'taskType', header: 'Type', sortKey: 'taskType', cell: (task) => task.taskType },
    {
      key: 'priority',
      header: 'Priority',
      sortKey: 'priority',
      cell: (task) => <StatusBadge status={task.priority} />,
    },
    {
      key: 'assignedTo',
      header: 'Assigned to',
      hideOnMobile: true,
      cell: (task) => <UserAvatar user={task.assignedTo} size="xs" showName />,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      cell: (task) => <StatusBadge status={task.status} />,
    },
  ]

  const openTaskRecord = (task: Task) => {
    if (task.bidder) navigate(paths.bidder(task.bidder))
    else if (task.opportunity) navigate(paths.opportunity(task.opportunity))
    else if (task.company) navigate(paths.company(task.company))
  }

  return (
    <>
      <ListPageShell
        tableId="tasks"
        title="My Tasks"
        description="Every follow-up you own, from the sales CRM and bid follow-up alike."
        actions={
          canCreate && (
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <Plus />
              New task
            </Button>
          )
        }
        summary={
          <div className="flex flex-col gap-3">
            {canViewTeam && (
              <div className="flex gap-2">
                {(['mine', 'team'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={scope === option}
                    onClick={() =>
                      state.setFilter('scope', option === 'mine' ? undefined : option)
                    }
                    className={cn(
                      'rounded-md border px-3 py-1.5 text-sm transition-colors',
                      'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      scope === option
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-border text-muted-foreground hover:bg-muted',
                    )}
                  >
                    {option === 'mine' ? 'My tasks' : "Team's tasks"}
                  </button>
                ))}
              </div>
            )}

            <div
              role="group"
              aria-label="Filter by queue"
              className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin"
            >
              {BUCKETS.map((bucket) => {
                const count = counts?.[bucket.value]
                const isActive = activeBucket === bucket.value
                return (
                  <button
                    key={bucket.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => state.setFilter('bucket', isActive ? undefined : bucket.value)}
                    className={cn(
                      'flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors',
                      'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                      isActive
                        ? 'border-primary bg-accent text-accent-foreground'
                        : 'border-border hover:bg-muted',
                    )}
                  >
                    {bucket.label}
                    <Badge
                      variant="muted"
                      className={cn(
                        bucket.value === 'overdue' &&
                          (count ?? 0) > 0 &&
                          'bg-destructive text-destructive-foreground',
                      )}
                    >
                      {count ?? 0}
                    </Badge>
                  </button>
                )
              })}
            </div>
          </div>
        }
        state={state}
        columns={columns}
        page={query.data}
        isLoading={query.isPending}
        isFetching={query.isFetching}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        getRowId={(task) => task.id}
        onRowClick={openTaskRecord}
        searchPlaceholder="Search tasks…"
        filters={
          <>
            <FilterSelect
              label="Module"
              value={state.filters.module}
              onChange={(value) => state.setFilter('module', value)}
              options={MODULES}
            />
            <FilterSelect
              label="Priority"
              value={state.filters.priority}
              onChange={(value) => state.setFilter('priority', value)}
              options={PRIORITIES}
            />
            <FilterSelect
              label="Type"
              value={state.filters.taskType}
              onChange={(value) => state.setFilter('taskType', value)}
              options={TASK_TYPES}
            />
          </>
        }
        rowActions={(task) => (
          <RowActions
            onEdit={() => {
              setEditing(task)
              setFormOpen(true)
            }}
            canEdit={canEdit}
            canDelete={false}
          >
            {canEdit && task.status === 'Open' && (
              <>
                <DropdownMenuItem onSelect={() => setCompleting(task)}>
                  <Check />
                  Mark complete
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setRescheduling(task)}>
                  <CalendarClock />
                  Reschedule
                </DropdownMenuItem>
              </>
            )}
          </RowActions>
        )}
        emptyState={
          <EmptyState
            icon={ListChecks}
            title={activeBucket === 'overdue' ? 'Nothing overdue' : 'No tasks in this view'}
            description="Schedule the next touch so a pursuit or bid package never goes quiet."
            action={
              canCreate && (
                <Button
                  onClick={() => {
                    setEditing(null)
                    setFormOpen(true)
                  }}
                >
                  <Plus />
                  New task
                </Button>
              )
            }
          />
        }
      />

      <TaskFormDialog open={formOpen} onOpenChange={setFormOpen} task={editing} />

      {completing && (
        <CompleteTaskDialog
          open={Boolean(completing)}
          onOpenChange={(open) => !open && setCompleting(null)}
          task={completing}
        />
      )}

      {rescheduling && (
        <RescheduleTaskDialog
          open={Boolean(rescheduling)}
          onOpenChange={(open) => !open && setRescheduling(null)}
          task={rescheduling}
        />
      )}
    </>
  )
}
