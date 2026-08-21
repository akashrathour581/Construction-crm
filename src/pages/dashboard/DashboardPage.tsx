import {
  Building2,
  CalendarClock,
  ClipboardList,
  Contact as ContactIcon,
  FolderKanban,
  MessageSquarePlus,
  PhoneCall,
  Plus,
  Target,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { KpiCard } from '@/components/common/KpiCard'
import { PageHeader } from '@/components/common/PageHeader'
import { KpiSkeleton } from '@/components/common/Skeletons'
import { StatusBadge } from '@/components/common/StatusBadge'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CompanyFormDialog } from '@/features/directory/components/CompanyFormDialog'
import { ContactFormDialog } from '@/features/directory/components/ContactFormDialog'
import { useDashboardQuery } from '@/features/dashboard/hooks/useDashboard'
import { OpportunityFormDialog } from '@/features/crm/components/OpportunityFormDialog'
import { TaskFormDialog } from '@/features/crm/components/TaskDialogs'
import { ProjectFormDialog } from '@/features/bidding/components/BiddingFormDialogs'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useCurrentUser, usePermission } from '@/store/hooks'
import { formatDate, formatLongDate, formatRelative } from '@/utils/format'

type QuickAction = 'opportunity' | 'company' | 'contact' | 'task' | 'project' | null

/**
 * Module 1 — the company tools dashboard.
 *
 * Everything here is the signed-in user's own work, except the team panel, which the API
 * only returns to roles with team visibility.
 */
export default function DashboardPage() {
  useDocumentTitle('Dashboard')

  const user = useCurrentUser()
  const navigate = useNavigate()
  const { data, isPending, isError, error, refetch } = useDashboardQuery()
  const [quickAction, setQuickAction] = useState<QuickAction>(null)

  const canAddOpportunity = usePermission('opportunities', 'create')
  const canAddCompany = usePermission('companies', 'create')
  const canAddContact = usePermission('contacts', 'create')
  const canAddTask = usePermission('tasks', 'create')
  const canAddProject = usePermission('projects', 'create')

  const counts = data?.counts

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={formatLongDate(new Date())}
        title={`Good ${greeting()}, ${user?.firstName ?? 'there'}`}
        description="Here is what needs your attention today."
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>
                <Plus />
                Quick add
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {canAddOpportunity && (
                <DropdownMenuItem onSelect={() => setQuickAction('opportunity')}>
                  <Target />
                  Add opportunity
                </DropdownMenuItem>
              )}
              {canAddCompany && (
                <DropdownMenuItem onSelect={() => setQuickAction('company')}>
                  <Building2 />
                  Add company
                </DropdownMenuItem>
              )}
              {canAddContact && (
                <DropdownMenuItem onSelect={() => setQuickAction('contact')}>
                  <ContactIcon />
                  Add contact
                </DropdownMenuItem>
              )}
              {canAddTask && (
                <DropdownMenuItem onSelect={() => setQuickAction('task')}>
                  <CalendarClock />
                  Schedule follow-up
                </DropdownMenuItem>
              )}
              {canAddProject && (
                <DropdownMenuItem onSelect={() => setQuickAction('project')}>
                  <FolderKanban />
                  Add bidding project
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => navigate(paths.interactions)}>
                <MessageSquarePlus />
                Log interaction
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      {isError && <ErrorState error={error} onRetry={() => refetch()} />}
      {isPending && !isError && <KpiSkeleton count={5} />}

      {counts && data && (
        <>
          <section
            aria-label="My work"
            className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5"
          >
            <KpiCard
              label="My overdue"
              value={String(counts.myOverdue)}
              icon={CalendarClock}
              tone={counts.myOverdue > 0 ? 'negative' : 'neutral'}
              to={`${paths.tasks}?bucket=overdue`}
            />
            <KpiCard
              label="Due today"
              value={String(counts.dueToday)}
              icon={ClipboardList}
              to={`${paths.tasks}?bucket=today`}
            />
            <KpiCard
              label="Upcoming (7 days)"
              value={String(counts.upcoming)}
              icon={CalendarClock}
              to={`${paths.tasks}?bucket=upcoming`}
            />
            <KpiCard
              label="Open assigned items"
              value={String(counts.openAssignedItems)}
              icon={ClipboardList}
              to={paths.tasks}
            />
            <KpiCard
              label="In my call queue"
              value={String(counts.callQueue)}
              icon={PhoneCall}
              tone={counts.callQueue > 0 ? 'warning' : 'neutral'}
              to={paths.callQueue}
            />
          </section>

          <div className="grid gap-5 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader className="flex-row items-start justify-between">
                <div>
                  <CardTitle>My work today</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Overdue and due today, across the CRM and bid follow-up.
                  </p>
                </div>
                <CardAction>
                  <Link to={paths.tasks} className="text-xs font-medium text-primary hover:underline">
                    View all tasks
                  </Link>
                </CardAction>
              </CardHeader>
              <CardContent className="p-0">
                {data.myWorkToday.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      size="sm"
                      title="Nothing outstanding"
                      description="Your queue is clear for today."
                    />
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Task</TableHead>
                        <TableHead>Related to</TableHead>
                        <TableHead>Module</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead>Priority</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.myWorkToday.map((task) => (
                        <TableRow
                          key={task.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => task.link && navigate(task.link)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' && task.link) navigate(task.link)
                          }}
                          className="cursor-pointer"
                        >
                          <TableCell className="max-w-56">
                            <span className="block truncate font-medium">{task.title}</span>
                          </TableCell>
                          <TableCell className="max-w-40 truncate text-muted-foreground">
                            {task.relatedLabel || '—'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{task.module}</TableCell>
                          <TableCell
                            className={cn(
                              'tabular-nums',
                              task.isOverdue
                                ? 'font-medium text-destructive'
                                : 'text-muted-foreground',
                            )}
                          >
                            {task.isOverdue ? 'Overdue' : formatDate(task.dueDate)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={task.priority} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent team activity</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {data.team ? 'Across the workspace' : 'Your recent interactions'}
                </p>
              </CardHeader>
              <CardContent className="p-0">
                {data.recentTeamActivity.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted-foreground">
                    No interactions logged yet.
                  </p>
                ) : (
                  <ul className="max-h-[420px] overflow-y-auto scrollbar-thin">
                    {data.recentTeamActivity.map((entry) => (
                      <li key={entry.id} className="border-b border-border last:border-b-0">
                        <Link
                          to={entry.link || paths.interactions}
                          className="block px-4 py-3 transition-colors hover:bg-muted/50"
                        >
                          <span className="block truncate text-sm font-medium">
                            {entry.subject}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                            <UserAvatar
                              user={{ fullName: entry.user, avatarUrl: null }}
                              size="xs"
                            />
                            {entry.user}
                            <span aria-hidden="true">·</span>
                            {entry.type}
                            <span aria-hidden="true">·</span>
                            {formatRelative(entry.occurredAt)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          {data.team && (
            <section aria-label="Team" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KpiCard
                label="Team overdue tasks"
                value={String(data.team.overdueTasks)}
                tone={data.team.overdueTasks > 0 ? 'negative' : 'neutral'}
                to={`${paths.tasks}?scope=team&bucket=overdue`}
              />
              <KpiCard
                label="Team open tasks"
                value={String(data.team.openTasks)}
                to={`${paths.tasks}?scope=team`}
              />
              <KpiCard
                label="My open opportunities"
                value={String(data.openOpportunities)}
                to={paths.opportunities}
              />
            </section>
          )}
        </>
      )}

      <OpportunityFormDialog
        open={quickAction === 'opportunity'}
        onOpenChange={(open) => !open && setQuickAction(null)}
      />
      <CompanyFormDialog
        open={quickAction === 'company'}
        onOpenChange={(open) => !open && setQuickAction(null)}
      />
      <ContactFormDialog
        open={quickAction === 'contact'}
        onOpenChange={(open) => !open && setQuickAction(null)}
      />
      <TaskFormDialog
        open={quickAction === 'task'}
        onOpenChange={(open) => !open && setQuickAction(null)}
      />
      <ProjectFormDialog
        open={quickAction === 'project'}
        onOpenChange={(open) => !open && setQuickAction(null)}
      />
    </div>
  )
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  return 'evening'
}
