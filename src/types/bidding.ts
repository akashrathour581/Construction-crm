import type { Auditable, ID, ISODateString } from './common'
import type { UserSummary } from './user'

/**
 * Bid Follow-up hierarchy: `BiddingProject → Package → Bidder`.
 * The bidder is the unit of work — it holds the status, the outreach count and the
 * timeline, and it is what appears in the Call Queue.
 */
export const PROJECT_STATUSES = ['Bidding', 'Submitted', 'Awarded', 'Lost', 'Cancelled'] as const

export type ProjectStatus = (typeof PROJECT_STATUSES)[number]

export interface BiddingProject extends Auditable {
  id: ID
  name: string
  projectNumber: string
  client: ID | null
  clientName: string | null
  location: string
  bidDueDate: string | null
  status: ProjectStatus
  preconOwner: UserSummary | null
  notes: string
  packageCount: number
  bidderCount: number
  bidsReceived: number
  /** True when the project came from a CRM opportunity. Never exposes the estimate. */
  transferredFromCrm: boolean
  isArchived: boolean
  archivedAt: ISODateString | null
  createdBy: UserSummary | null
}

export interface BiddingProjectPayload {
  name: string
  projectNumber: string
  client?: ID | null
  location: string
  bidDueDate?: string | null
  status: ProjectStatus
  preconOwnerId?: ID | null
  notes: string
}

export interface Package extends Auditable {
  id: ID
  project: ID
  projectName: string
  name: string
  trade: ID | null
  tradeName: string | null
  scopeNotes: string
  dueDate: string | null
  sortOrder: number
  bidderCount: number
  bidsReceived: number
  isArchived: boolean
}

export interface PackagePayload {
  project: ID
  name: string
  trade?: ID | null
  scopeNotes: string
  dueDate?: string | null
  sortOrder?: number
}

// ---------------------------------------------------------------------- bidders
export const BIDDER_STATUSES = [
  'Not contacted',
  'Invite sent',
  'Attempted',
  'Contacted',
  'No response',
  'Wrong contact',
  'Interested',
  'Needs information',
  'Follow-up needed',
  'Bid expected',
  'Bid received',
  'Declined',
] as const

export type BidderStatus = (typeof BIDDER_STATUSES)[number]

/** Statuses that take a bidder out of the chase. */
export const CLOSED_BIDDER_STATUSES: BidderStatus[] = ['Bid received', 'Declined']

/** Statuses reachable through the generic status action; the rest have their own flow. */
export const MANUAL_BIDDER_STATUSES: BidderStatus[] = BIDDER_STATUSES.filter(
  (status) => !CLOSED_BIDDER_STATUSES.includes(status),
)

export interface Bidder extends Auditable {
  id: ID
  package: ID
  packageName: string
  projectId: ID
  projectName: string
  company: ID
  companyName: string
  contact: ID | null
  contactName: string | null
  contactPhone: string | null
  contactEmail: string | null
  status: BidderStatus
  owner: UserSummary | null
  outreachAttempts: number
  lastInteractionAt: ISODateString | null
  expectedBidDate: string | null
  bidReceivedAt: ISODateString | null
  /** Absent for roles without `financial:view`. */
  bidAmount?: string | null
  declineReason: ID | null
  declineReasonName: string | null
  declineNotes: string
  notes: string
  nextFollowUpDate: string | null
  nextFollowUpTime: string | null
  isClosed: boolean
  isArchived: boolean
}

export interface BidderPayload {
  package: ID
  company: ID
  contact?: ID | null
  status?: BidderStatus
  ownerId?: ID | null
  expectedBidDate?: string | null
  notes: string
}

// ------------------------------------------------------------ bidder activities
export const BIDDER_ACTIVITY_TYPES = [
  'Phone Call',
  'Voicemail',
  'Email',
  'Text Message',
  'Meeting',
  'Bid Invite Sent',
  'Bid Documents Sent',
  'Addendum Sent',
  'Proposal/Bid Received',
  'Internal Note',
  'Status Change',
  'Other',
] as const

export type BidderActivityType = (typeof BIDDER_ACTIVITY_TYPES)[number]

export const BIDDER_OUTCOMES = [
  'No answer',
  'Left voicemail',
  'Spoke with contact',
  'Needs more information',
  'Will submit a bid',
  'Unsure about bidding',
  'Declined to bid',
  'Wrong contact',
  'Bid received',
  'Other',
] as const

export type BidderOutcome = (typeof BIDDER_OUTCOMES)[number]

/**
 * Mirrors the server's suggestion table so the dialog can preview the status change
 * before it is applied. The server still decides — this is for the preview only.
 */
export const OUTCOME_STATUS_HINTS: Partial<Record<BidderOutcome, BidderStatus>> = {
  'No answer': 'Attempted',
  'Left voicemail': 'Attempted',
  'Spoke with contact': 'Contacted',
  'Needs more information': 'Follow-up needed',
  'Will submit a bid': 'Bid expected',
  'Unsure about bidding': 'Follow-up needed',
  'Declined to bid': 'Declined',
  'Wrong contact': 'Attempted',
  'Bid received': 'Bid received',
}

export interface BidderActivity extends Auditable {
  id: ID
  bidder: ID
  bidderLabel: string
  activityType: BidderActivityType
  outcome: BidderOutcome | ''
  notes: string
  occurredAt: ISODateString
  loggedBy: UserSummary | null
  statusFrom: string
  statusTo: string
  isSystemGenerated: boolean
  suggestedStatus: BidderStatus | null
}

export interface LogBidderActivityPayload {
  activityType: BidderActivityType
  outcome?: BidderOutcome | ''
  notes?: string
  occurredAt?: ISODateString
  applySuggestedStatus?: boolean
  status?: BidderStatus
  nextFollowUpDate?: string | null
  nextFollowUpTime?: string | null
}

export interface LogBidderActivityResponse {
  bidder: Bidder
  activity: BidderActivity
  suggestedStatus: BidderStatus | null
  appliedStatus: BidderStatus | null
}

export interface DeclineReason {
  id: ID
  name: string
  sortOrder: number
}

export interface DeclineBidderPayload {
  declineReason: ID
  declineNotes?: string
}

export interface MarkBidReceivedPayload {
  bidAmount?: string | number | null
  receivedAt?: ISODateString
  notes?: string
}

export interface MarkBidExpectedPayload {
  expectedBidDate?: string | null
  notes?: string
}

export interface BidderActionResponse {
  bidder: Bidder
  followUpsClosed: number
}

// ------------------------------------------------------------------- call queue
export interface CallQueueParams {
  /** `mine` (default) shows only the caller's queue; `all` shows everyone's. */
  scope?: 'mine' | 'all'
  project?: ID
  owner?: ID
}

export interface CallQueueEntry {
  id: ID
  companyName: string
  contactName: string | null
  contactPhone: string
  projectName: string
  packageName: string
  status: BidderStatus
  outreachAttempts: number
  dueDate: string
  dueTime: string | null
  isOverdue: boolean
  assignedTo: string | null
  taskId: ID
}
