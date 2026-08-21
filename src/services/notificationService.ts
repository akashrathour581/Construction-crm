import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import { buildListQuery, toPage } from '@/api/pagination'
import type {
  DrfPaginated,
  ID,
  ListParams,
  Notification,
  NotificationPreferences,
  Page,
} from '@/types'

export const notificationService = {
  async list(params: ListParams = {}): Promise<Page<Notification>> {
    const data = await http.get<DrfPaginated<Notification>>(endpoints.notifications.list, {
      params: buildListQuery(params),
    })
    return toPage(data, params)
  },

  async unreadCount(): Promise<number> {
    const { count } = await http.get<{ count: number }>(endpoints.notifications.unreadCount)
    return count
  },

  markRead(id: ID, read = true): Promise<Notification> {
    return http.post<Notification>(endpoints.notifications.markRead(id), { read })
  },

  markAllRead(): Promise<{ count: number }> {
    return http.post<{ count: number }>(endpoints.notifications.markAllRead, {})
  },

  remove(id: ID): Promise<void> {
    return http.delete<void>(endpoints.notifications.remove(id))
  },

  preferences(): Promise<NotificationPreferences> {
    return http.get<NotificationPreferences>(endpoints.notifications.preferences)
  },

  updatePreferences(payload: Partial<NotificationPreferences>): Promise<NotificationPreferences> {
    return http.patch<NotificationPreferences>(endpoints.notifications.preferences, payload)
  },
}
