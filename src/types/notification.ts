import type { ID, ISODateString } from './common'

export const NOTIFICATION_TYPES = [
  'Follow-up Overdue',
  'Follow-up Due Today',
  'Follow-up Upcoming',
  'Bid Due',
  'Bid Expected',
  'Bid Received',
  'Status Change',
  'Proposal Aging',
  'Assigned',
  'System',
] as const

export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'critical'

export interface Notification {
  id: ID
  notificationType: NotificationType
  severity: NotificationSeverity
  title: string
  body: string
  /** In-app route this notification points at, e.g. `/bidders/12`. */
  link: string
  read: boolean
  readAt: ISODateString | null
  createdAt: ISODateString
}

export interface NotificationPreferences {
  emailDigest: boolean
  followUpReminders: boolean
  bidEvents: boolean
  statusChanges: boolean
  assignments: boolean
}
