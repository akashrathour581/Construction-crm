import { Building2, Mail, Pencil, Phone, Plus, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { DetailGrid } from '@/components/common/DetailGrid'
import { DetailPageShell } from '@/components/common/DetailPageShell'
import { EmptyState } from '@/components/common/EmptyState'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { InteractionTimeline } from '@/features/crm/components/InteractionTimeline'
import { TaskFormDialog } from '@/features/crm/components/TaskDialogs'
import { useTasksQuery } from '@/features/crm/hooks/useCrm'
import { ContactFormDialog } from '@/features/directory/components/ContactFormDialog'
import { useContactQuery } from '@/features/directory/hooks/useDirectory'
import { paths } from '@/routes/paths'
import { usePermission } from '@/store/hooks'
import { formatDate, formatRelative } from '@/utils/format'

export default function ContactDetailPage() {
  const { id = '' } = useParams()
  const query = useContactQuery(id)
  const contact = query.data

  const canEdit = usePermission('contacts', 'edit')
  const canAddTask = usePermission('tasks', 'create')
  const [editOpen, setEditOpen] = useState(false)
  const [taskOpen, setTaskOpen] = useState(false)

  const tasksQuery = useTasksQuery(
    { pageSize: 20, filters: { contact: id, scope: 'all' }, ordering: 'dueDate' },
    { enabled: Boolean(id) },
  )

  return (
    <DetailPageShell
      isLoading={query.isPending}
      isError={query.isError}
      error={query.error}
      onRetry={() => query.refetch()}
      recordLabel={contact?.fullName}
      backTo={paths.contacts}
      backLabel="Back to contacts"
    >
      {contact && (
        <>
          <PageHeader
            eyebrow={
              <>
                <Building2 className="size-3.5" aria-hidden="true" />
                <Link
                  to={paths.company(contact.company)}
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  {contact.companyName}
                </Link>
              </>
            }
            title={contact.fullName}
            description={contact.jobTitle}
            actions={
              <div className="flex flex-wrap gap-2">
                {canAddTask && (
                  <Button variant="outline" onClick={() => setTaskOpen(true)}>
                    <Plus />
                    Follow-up
                  </Button>
                )}
                {canEdit && (
                  <Button variant="outline" onClick={() => setEditOpen(true)}>
                    <Pencil />
                    Edit
                  </Button>
                )}
              </div>
            }
            meta={
              <>
                <StatusBadge status={contact.isActive ? 'Active' : 'Inactive'} withDot />
                {contact.isPrimary && <Badge variant="muted">Primary contact</Badge>}
                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Mail className="size-3.5" aria-hidden="true" />
                    {contact.email}
                  </a>
                )}
                {contact.phone && (
                  <a
                    href={`tel:${contact.phone}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Phone className="size-3.5" aria-hidden="true" />
                    {contact.phone}
                  </a>
                )}
                {contact.mobile && (
                  <a
                    href={`tel:${contact.mobile}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Smartphone className="size-3.5" aria-hidden="true" />
                    {contact.mobile}
                  </a>
                )}
              </>
            }
          />

          <Card>
            <CardContent>
              <DetailGrid
                columns={3}
                fields={[
                  { label: 'Job title', value: contact.jobTitle || '—' },
                  {
                    label: 'Company',
                    value: (
                      <Link
                        to={paths.company(contact.company)}
                        className="hover:text-primary hover:underline"
                      >
                        {contact.companyName}
                      </Link>
                    ),
                  },
                  {
                    label: 'Record owner',
                    value: <UserAvatar user={contact.owner} size="xs" showName />,
                  },
                  {
                    label: 'Last contact',
                    value: contact.lastInteractionAt
                      ? formatRelative(contact.lastInteractionAt)
                      : 'Never',
                  },
                  { label: 'Added', value: formatDate(contact.createdAt) },
                  { label: 'Notes', value: contact.notes || '—', wide: true },
                ]}
              />
            </CardContent>
          </Card>

          <Tabs defaultValue="timeline">
            <TabsList>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="tasks">Tasks ({tasksQuery.data?.count ?? 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="timeline">
              <Card>
                <CardContent>
                  <InteractionTimeline
                    scope={{ kind: 'contact', id: contact.id }}
                    defaultLinks={{ company: contact.company }}
                    contextLabel={`${contact.fullName} · ${contact.companyName}`}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="tasks">
              <Card>
                <CardHeader>
                  <CardTitle>Tasks</CardTitle>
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
                              {formatDate(task.dueDate)}
                            </span>
                          </span>
                          <StatusBadge status={task.isOverdue ? 'Overdue' : task.status} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4">
                      <EmptyState size="sm" title="No tasks scheduled" />
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <ContactFormDialog open={editOpen} onOpenChange={setEditOpen} contact={contact} />
          <TaskFormDialog
            open={taskOpen}
            onOpenChange={setTaskOpen}
            links={{ contact: contact.id, company: contact.company }}
            contextLabel={contact.fullName}
          />
        </>
      )}
    </DetailPageShell>
  )
}
