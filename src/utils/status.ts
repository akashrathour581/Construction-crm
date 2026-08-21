import type { Tone } from '@/types'

/**
 * One place that maps every status string in the product to a semantic tone, so an
 * opportunity status, a bidder status and a task priority all read consistently.
 */
const TONE_BY_STATUS: Record<string, Tone> = {
  // ---- positive / settled well
  Won: 'success',
  Awarded: 'success',
  Completed: 'success',
  'Bid received': 'success',
  Interested: 'success',
  Active: 'success',
  Preferred: 'success',
  Prequalified: 'success',
  'Spoke with contact': 'success',
  'Will submit a bid': 'success',

  // ---- work in flight
  Reviewing: 'info',
  Estimating: 'info',
  'Site Walk Scheduled': 'info',
  Submitted: 'info',
  Bidding: 'info',
  Contacted: 'info',
  'Invite sent': 'info',
  'Bid expected': 'info',
  Open: 'info',

  // ---- waiting on someone
  'New Lead': 'warning',
  'Follow-Up': 'warning',
  'Follow-up needed': 'warning',
  'Needs information': 'warning',
  'Not contacted': 'warning',
  Attempted: 'warning',
  'No response': 'warning',
  'Wrong contact': 'warning',
  'On Hold': 'warning',
  Pending: 'warning',
  Prospect: 'warning',
  Invited: 'warning',
  'No answer': 'warning',
  'Left voicemail': 'warning',
  'Unsure about bidding': 'warning',
  'Needs more information': 'warning',
  Overdue: 'danger',

  // ---- negative
  Lost: 'danger',
  'No Bid': 'danger',
  Declined: 'danger',
  'Declined to bid': 'danger',
  Cancelled: 'danger',
  Inactive: 'danger',
  Withdrawn: 'danger',
  'Do Not Use': 'danger',
  Expired: 'danger',

  // ---- neutral
  Other: 'neutral',
  Archived: 'neutral',
}

const TONE_BY_PRIORITY: Record<string, Tone> = {
  Urgent: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
}

export function statusTone(status: string | null | undefined): Tone {
  if (!status) return 'neutral'
  return TONE_BY_STATUS[status] ?? TONE_BY_PRIORITY[status] ?? 'neutral'
}

/** Tailwind classes per tone, shared by badges, dots and chart legends. */
export const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'border-border bg-muted text-muted-foreground',
  info: 'border-info/25 bg-info/10 text-info dark:bg-info/15',
  success: 'border-success/25 bg-success/10 text-success dark:bg-success/15',
  warning: 'border-warning/25 bg-warning/10 text-warning dark:bg-warning/15',
  danger: 'border-destructive/25 bg-destructive/10 text-destructive dark:bg-destructive/15',
}

export const TONE_DOT_CLASSES: Record<Tone, string> = {
  neutral: 'bg-muted-foreground',
  info: 'bg-info',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
}
