import { Bell, CheckCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { formatRelative } from '@/utils/format'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsQuery,
  useUnreadCountQuery,
} from '@/features/notifications/hooks/useNotifications'
import type { NotificationSeverity } from '@/types'

const SEVERITY_DOT: Record<NotificationSeverity, string> = {
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  critical: 'bg-destructive',
}

/** Header bell: unread count, the five most recent items and a mark-all action. */
export function NotificationsMenu() {
  const navigate = useNavigate()
  const { data: unreadCount = 0 } = useUnreadCountQuery()
  const { data: page, isPending } = useNotificationsQuery({ pageSize: 5 })
  const markRead = useMarkNotificationRead()
  const markAllRead = useMarkAllNotificationsRead()

  const notifications = page?.results ?? []

  const open = (id: string, link: string, read: boolean) => {
    if (!read) markRead.mutate({ id, read: true })
    navigate(link)
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative"
          aria-label={
            unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
          }
        >
          <Bell />
          {unreadCount > 0 && (
            <span
              className="absolute top-1 right-1 flex size-4 items-center justify-center rounded-full bg-destructive text-[9px] font-semibold text-destructive-foreground tabular-nums"
              aria-hidden="true"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <h2 className="text-sm font-semibold">Notifications</h2>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => markAllRead.mutate()}
              disabled={markAllRead.isPending}
            >
              <CheckCheck />
              Mark all read
            </Button>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto scrollbar-thin">
          {isPending && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">Loading…</p>
          )}
          {!isPending && notifications.length === 0 && (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              You are all caught up.
            </p>
          )}
          <ul>
            {notifications.map((notification) => (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={() => open(notification.id, notification.link, notification.read)}
                  className={cn(
                    'flex w-full gap-2.5 border-b border-border px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-muted/60',
                    !notification.read && 'bg-accent/40',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1.5 size-1.5 shrink-0 rounded-full',
                      notification.read ? 'bg-transparent' : SEVERITY_DOT[notification.severity],
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{notification.title}</span>
                    <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">
                      {notification.body}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      {formatRelative(notification.createdAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-border p-2">
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link to={paths.notifications}>View all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
