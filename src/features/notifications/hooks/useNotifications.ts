import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { queryKeys } from '@/lib/queryKeys'
import { toast } from '@/lib/toast'
import { notificationService } from '@/services'
import type { ID, ListParams, NotificationPreferences } from '@/types'

export function useNotificationsQuery(params: ListParams = {}) {
  return useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: () => notificationService.list(params),
    placeholderData: (previous) => previous,
  })
}

/**
 * Unread badge count. Polled because notifications originate from Celery sweeps on the
 * server rather than from anything the user did in this tab.
 */
export function useUnreadCountQuery() {
  return useQuery({
    queryKey: queryKeys.notifications.unreadCount(),
    queryFn: () => notificationService.unreadCount(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}

function useInvalidateNotifications() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
  }
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications()
  return useMutation({
    mutationFn: ({ id, read }: { id: ID; read?: boolean }) =>
      notificationService.markRead(id, read),
    onSuccess: invalidate,
    onError: (error) => toast.error(error, 'Could not update the notification.'),
  })
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateNotifications()
  return useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => {
      invalidate()
      toast.success('All notifications marked as read')
    },
    onError: (error) => toast.error(error, 'Could not mark notifications as read.'),
  })
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications()
  return useMutation({
    mutationFn: (id: ID) => notificationService.remove(id),
    onSuccess: invalidate,
    onError: (error) => toast.error(error, 'Could not remove the notification.'),
  })
}

export function useNotificationPreferencesQuery() {
  return useQuery({
    queryKey: queryKeys.notifications.preferences(),
    queryFn: () => notificationService.preferences(),
  })
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: Partial<NotificationPreferences>) =>
      notificationService.updatePreferences(payload),
    onSuccess: (preferences) => {
      queryClient.setQueryData(queryKeys.notifications.preferences(), preferences)
      toast.success('Notification preferences saved')
    },
    onError: (error) => toast.error(error, 'Could not save your preferences.'),
  })
}
