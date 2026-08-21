import { Bell, CheckCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { EmptyState } from '@/components/common/EmptyState'
import { ErrorState } from '@/components/common/ErrorState'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsQuery,
  useUnreadCountQuery,
} from '@/features/notifications/hooks/useNotifications'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/utils'
import { formatDateTime, formatRelative } from '@/utils/format'
import type { NotificationSeverity } from '@/types'

const SEVERITY_DOT: Record<NotificationSeverity, string> = {
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  critical: 'bg-destructive',
}

export default function NotificationsPage() {
  useDocumentTitle('Notifications')

  const navigate = useNavigate()
  const [tab, setTab] = useState<'all' | 'unread'>('all')

  const query = useNotificationsQuery({
    pageSize: 50,
    filters: tab === 'unread' ? { unread: 'true' } : undefined,
  })
  const { data: unreadCount = 0 } = useUnreadCountQuery()
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()
  const removeNotification = useDeleteNotification()

  const notifications = query.data?.results ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Notifications"
        description="Follow-up reminders, bid events and status changes raised by the system."
        actions={
          unreadCount > 0 && (
            <Button
              variant="outline"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
            >
              <CheckCheck />
              Mark all as read
            </Button>
          )
        }
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as 'all' | 'unread')}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread ({unreadCount})</TabsTrigger>
        </TabsList>
      </Tabs>

      {query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}

      {query.isPending && (
        <Card>
          <CardContent className="space-y-4">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {!query.isPending && !query.isError && notifications.length === 0 && (
        <EmptyState
          icon={Bell}
          title={tab === 'unread' ? 'Nothing unread' : 'No notifications yet'}
          description="Alerts appear here when a follow-up falls due, a bid arrives or a status changes."
        />
      )}

      {notifications.length > 0 && (
        <Card className="overflow-hidden">
          <ul>
            {notifications.map((notification) => (
              <li
                key={notification.id}
                className={cn(
                  'flex items-start gap-3 border-b border-border p-4 last:border-b-0',
                  !notification.read && 'bg-accent/30',
                )}
              >
                <span
                  className={cn(
                    'mt-1.5 size-2 shrink-0 rounded-full',
                    notification.read ? 'bg-border' : SEVERITY_DOT[notification.severity],
                  )}
                  aria-hidden="true"
                />

                <button
                  type="button"
                  onClick={() => {
                    if (!notification.read) markRead.mutate({ id: notification.id, read: true })
                    if (notification.link) navigate(notification.link)
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block text-sm font-medium">{notification.title}</span>
                  {notification.body && (
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {notification.body}
                    </span>
                  )}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    <time
                      dateTime={notification.createdAt}
                      title={formatDateTime(notification.createdAt)}
                    >
                      {formatRelative(notification.createdAt)}
                    </time>
                    <span aria-hidden="true"> · </span>
                    {notification.notificationType}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {!notification.read && (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Mark as read"
                      onClick={() => markRead.mutate({ id: notification.id, read: true })}
                    >
                      <CheckCheck />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Remove notification"
                    onClick={() => removeNotification.mutate(notification.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
