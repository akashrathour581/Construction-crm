import { Building2, Globe, Mail, Pencil, Phone, Plus } from 'lucide-react'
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
import { useOpportunitiesQuery, useTasksQuery } from '@/features/crm/hooks/useCrm'
import { CompanyFormDialog } from '@/features/directory/components/CompanyFormDialog'
import { ContactFormDialog } from '@/features/directory/components/ContactFormDialog'
import { useCompanyQuery, useContactsQuery } from '@/features/directory/hooks/useDirectory'
import { paths } from '@/routes/paths'
import { useCanViewFinancials, usePermission } from '@/store/hooks'
import { formatCompactCurrency, formatDate, formatRelative } from '@/utils/format'

export default function CompanyDetailPage() {
  const { id = '' } = useParams()
  const query = useCompanyQuery(id)
  const company = query.data

  const canEdit = usePermission('companies', 'edit')
  const canAddContact = usePermission('contacts', 'create')
  const canAddTask = usePermission('tasks', 'create')
  const canSeeMoney = useCanViewFinancials()

  const [editOpen, setEditOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [taskOpen, setTaskOpen] = useState(false)

  const contactsQuery = useContactsQuery(
    { pageSize: 50, filters: { company: id }, ordering: 'firstName' },
    { enabled: Boolean(id) },
  )
  const opportunitiesQuery = useOpportunitiesQuery(
    { pageSize: 20, filters: { company: id }, ordering: '-createdAt' },
    { enabled: Boolean(id) },
  )
  const tasksQuery = useTasksQuery(
    { pageSize: 20, filters: { company: id, scope: 'all' }, ordering: 'dueDate' },
    { enabled: Boolean(id) },
  )

  return (
    <DetailPageShell
      isLoading={query.isPending}
      isError={query.isError}
      error={query.error}
      onRetry={() => query.refetch()}
      recordLabel={company?.name}
      backTo={paths.companies}
      backLabel="Back to companies"
    >
      {company && (
        <>
          <PageHeader
            eyebrow={
              <>
                <Building2 className="size-3.5" aria-hidden="true" />
                {company.companyType}
              </>
            }
            title={company.name}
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
                <StatusBadge status={company.relationship} withDot />
                {!company.isActive && <Badge variant="muted">Inactive</Badge>}
                {company.prequalified && <StatusBadge status="Prequalified" />}
                {company.phone && (
                  <a
                    href={`tel:${company.phone}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Phone className="size-3.5" aria-hidden="true" />
                    {company.phone}
                  </a>
                )}
                {company.email && (
                  <a
                    href={`mailto:${company.email}`}
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Mail className="size-3.5" aria-hidden="true" />
                    {company.email}
                  </a>
                )}
                {company.website && (
                  <a
                    href={`https://${company.website.replace(/^https?:\/\//, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary"
                  >
                    <Globe className="size-3.5" aria-hidden="true" />
                    {company.website}
                  </a>
                )}
              </>
            }
          />

          <Card>
            <CardContent>
              <DetailGrid
                fields={[
                  { label: 'Record owner', value: <UserAvatar user={company.owner} size="xs" showName /> },
                  { label: 'Primary contact', value: company.primaryContact?.fullName ?? '—' },
                  { label: 'Contacts', value: String(company.contactCount) },
                  {
                    label: 'Trades',
                    value:
                      company.trades.map((trade) => trade.name).join(', ') || '—',
                  },
                  {
                    label: 'Address',
                    value:
                      [company.addressLine1, company.city, company.state, company.postalCode]
                        .filter(Boolean)
                        .join(', ') || '—',
                    wide: true,
                  },
                  {
                    label: 'Last contact',
                    value: company.lastInteractionAt
                      ? formatRelative(company.lastInteractionAt)
                      : 'Never',
                  },
                  { label: 'Added', value: formatDate(company.createdAt) },
                  {
                    label: 'Insurance expires',
                    value: company.insuranceExpiresOn
                      ? formatDate(company.insuranceExpiresOn)
                      : '—',
                  },
                  { label: 'Notes', value: company.notes || '—', wide: true },
                  // Only rendered when the API sent it — roles without the capability
                  // never receive the field at all.
                  ...(company.confidentialNotes !== undefined
                    ? [
                        {
                          label: 'Confidential notes',
                          value: company.confidentialNotes || '—',
                          wide: true,
                        },
                      ]
                    : []),
                ]}
              />
            </CardContent>
          </Card>

          <Tabs defaultValue="timeline">
            <TabsList>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="contacts">
                Contacts ({contactsQuery.data?.count ?? 0})
              </TabsTrigger>
              <TabsTrigger value="opportunities">
                Opportunities ({opportunitiesQuery.data?.count ?? 0})
              </TabsTrigger>
              <TabsTrigger value="tasks">Tasks ({tasksQuery.data?.count ?? 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="timeline">
              <Card>
                <CardContent>
                  <InteractionTimeline
                    scope={{ kind: 'company', id: company.id }}
                    contextLabel={company.name}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="contacts">
              <Card>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle>Contacts</CardTitle>
                  {canAddContact && (
                    <Button size="sm" variant="outline" onClick={() => setContactOpen(true)}>
                      <Plus />
                      Add contact
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  {contactsQuery.data && contactsQuery.data.results.length > 0 ? (
                    <ul>
                      {contactsQuery.data.results.map((contact) => (
                        <li key={contact.id} className="border-b border-border last:border-b-0">
                          <Link
                            to={paths.contact(contact.id)}
                            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                          >
                            <UserAvatar user={{ fullName: contact.fullName, avatarUrl: null }} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">
                                {contact.fullName}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {[contact.jobTitle, contact.email].filter(Boolean).join(' · ')}
                              </span>
                            </span>
                            {contact.isPrimary && <Badge variant="muted">Primary</Badge>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4">
                      <EmptyState size="sm" title="No contacts yet" />
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="opportunities">
              <Card>
                <CardHeader>
                  <CardTitle>Opportunities</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {opportunitiesQuery.data && opportunitiesQuery.data.results.length > 0 ? (
                    <ul>
                      {opportunitiesQuery.data.results.map((opportunity) => (
                        <li
                          key={opportunity.id}
                          className="border-b border-border last:border-b-0"
                        >
                          <Link
                            to={paths.opportunity(opportunity.id)}
                            className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">
                                {opportunity.name}
                              </span>
                              <span className="block text-xs text-muted-foreground">
                                {opportunity.bidDueDate
                                  ? `Bid due ${formatDate(opportunity.bidDueDate)}`
                                  : 'No bid date'}
                              </span>
                            </span>
                            {canSeeMoney && opportunity.estimatedValue && (
                              <span className="shrink-0 text-sm tabular-nums">
                                {formatCompactCurrency(Number(opportunity.estimatedValue))}
                              </span>
                            )}
                            <StatusBadge status={opportunity.status} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-4">
                      <EmptyState size="sm" title="No opportunities for this company" />
                    </div>
                  )}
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
                              {formatDate(task.dueDate)} · {task.assignedTo?.fullName ?? 'Unassigned'}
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

          <CompanyFormDialog open={editOpen} onOpenChange={setEditOpen} company={company} />
          <ContactFormDialog
            open={contactOpen}
            onOpenChange={setContactOpen}
            defaultCompanyId={company.id}
          />
          <TaskFormDialog
            open={taskOpen}
            onOpenChange={setTaskOpen}
            links={{ company: company.id }}
            contextLabel={company.name}
          />
        </>
      )}
    </DetailPageShell>
  )
}
