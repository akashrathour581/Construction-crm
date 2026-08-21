import type { Auditable, ID, ISODateString } from './common'
import type { UserSummary } from './user'

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const

export type Priority = (typeof PRIORITIES)[number]

// ---------------------------------------------------------------- opportunities
export const OPPORTUNITY_STATUSES = [
  'New Lead',
  'Reviewing',
  'Site Walk Scheduled',
  'Estimating',
  'Submitted',
  'Follow-Up',
  'Won',
  'Lost',
  'No Bid',
  'On Hold',
] as const

export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number]

/** Statuses that mean the pursuit is still live. Mirrors `Opportunity.OPEN_STATUSES`. */
export const OPEN_OPPORTUNITY_STATUSES: OpportunityStatus[] = [
  'New Lead',
  'Reviewing',
  'Site Walk Scheduled',
  'Estimating',
  'Submitted',
  'Follow-Up',
]

export const CLOSED_OPPORTUNITY_STATUSES: OpportunityStatus[] = ['Won', 'Lost', 'No Bid']

export interface Opportunity extends Auditable {
  id: ID
  name: string
  company: ID
  companyName: string
  primaryContact: ID | null
  primaryContactName: string | null
  status: OpportunityStatus
  priority: Priority
  /** Absent for roles without `financial:view`. */
  estimatedValue?: string | null
  proposalValue?: string | null
  bidDueDate: string | null
  location: string
  assignedTo: UserSummary | null
  estimator: UserSummary | null
  notes: string
  outcomeReason: string
  isOpen: boolean
  /** Open pursuit with no scheduled task — the flag from business rule 25.1. */
  needsFollowUp: boolean
  nextFollowUpDate: string | null
  openTaskCount: number
  lastInteractionAt: ISODateString | null
  isArchived: boolean
  archivedAt: ISODateString | null
  archivedBy: UserSummary | null
  createdBy: UserSummary | null
}

export interface OpportunityPayload {
  name: string
  company: ID
  primaryContact?: ID | null
  status: OpportunityStatus
  priority: Priority
  estimatedValue?: string | number | null
  proposalValue?: string | number | null
  bidDueDate?: string | null
  location: string
  assignedToId?: ID | null
  estimatorId?: ID | null
  notes: string
  outcomeReason?: string
}

export interface ChangeOpportunityStatusPayload {
  status: OpportunityStatus
  note?: string
  outcomeReason?: string
}

export interface TransferToBiddingPayload {
  projectNumber?: string
  preconOwner?: ID | null
}

// ----------------------------------------------------------------- interactions
export const INTERACTION_TYPES = [
  'Phone Call',
  'Email',
  'Text Message',
  'Meeting',
  'Site Walk',
  'Proposal Sent',
  'Proposal Follow-up',
  'Estimate Revision',
  'Contract Discussion',
  'Referral Received',
  'Vendor/Sub Communication',
  'Internal Note',
  'Status Change',
  'Other',
] as const

export type InteractionType = (typeof INTERACTION_TYPES)[number]

/** Types a user can log by hand — `Status Change` is written by the system only. */
export const LOGGABLE_INTERACTION_TYPES: InteractionType[] = INTERACTION_TYPES.filter(
  (type) => type !== 'Status Change',
)

export interface Interaction extends Auditable {
  id: ID
  interactionType: InteractionType
  subject: string
  notes: string
  occurredAt: ISODateString
  loggedBy: UserSummary | null
  company: ID | null
  companyName: string | null
  contact: ID | null
  contactName: string | null
  opportunity: ID | null
  opportunityName: string | null
  bidder: ID | null
  statusFrom: string
  statusTo: string
  isSystemGenerated: boolean
  relatedLabel: string
}

export interface InteractionPayload {
  interactionType: InteractionType
  subject: string
  notes: string
  occurredAt: ISODateString
  company?: ID | null
  contact?: ID | null
  opportunity?: ID | null
  bidder?: ID | null
}

/** Which record a timeline is scoped to. */
export type InteractionScopeKind = 'company' | 'contact' | 'opportunity' | 'bidder'

// ------------------------------------------------------------------------ tasks
export const TASK_TYPES = [
  'Phone Call',
  'Email',
  'Text Message',
  'Meeting',
  'Site Walk',
  'Proposal Follow-up',
  'Estimate Revision Follow-up',
  'Internal Review',
  'Other',
] as const

export type TaskType = (typeof TASK_TYPES)[number]

export const TASK_STATUSES = ['Open', 'Completed', 'Cancelled'] as const

export type TaskStatus = (typeof TASK_STATUSES)[number]

export type TaskModule = 'CRM' | 'Bid Follow-Up'

export type TaskBucket = 'overdue' | 'today' | 'upcoming' | 'open' | 'completed'

export interface Task extends Auditable {
  id: ID
  title: string
  description: string
  taskType: TaskType
  module: TaskModule
  assignedTo: UserSummary | null
  dueDate: string
  dueTime: string | null
  priority: Priority
  status: TaskStatus
  company: ID | null
  companyName: string | null
  contact: ID | null
  opportunity: ID | null
  opportunityName: string | null
  bidder: ID | null
  relatedLabel: string
  isOverdue: boolean
  isDueToday: boolean
  outcome: string
  completedAt: ISODateString | null
  completedBy: UserSummary | null
  createdBy: UserSummary | null
}

export interface TaskPayload {
  title: string
  description: string
  taskType: TaskType
  assignedToId: ID
  dueDate: string
  dueTime?: string | null
  priority: Priority
  status: TaskStatus
  company?: ID | null
  contact?: ID | null
  opportunity?: ID | null
  bidder?: ID | null
}

export interface CompleteTaskPayload {
  outcome?: string
  nextDueDate?: string | null
  nextDueTime?: string | null
  nextTitle?: string
}

export interface TaskCounts {
  overdue: number
  today: number
  upcoming: number
  open: number
  completed: number
}

// -------------------------------------------------------------------- proposals
export const PROPOSAL_OUTCOMES = ['Pending', 'Won', 'Lost', 'Withdrawn'] as const

export type ProposalOutcome = (typeof PROPOSAL_OUTCOMES)[number]

export interface Proposal extends Auditable {
  id: ID
  opportunity: ID
  opportunityName: string
  companyName: string
  /** Absent for roles without `financial:view`. */
  amount?: string
  sentDate: string
  outcome: ProposalOutcome
  decidedOn: string | null
  notes: string
  ageInDays: number
  /** Pending and past the configured threshold (business rule 25.2). */
  isAging: boolean
  isArchived: boolean
  createdBy: UserSummary | null
}

export interface ProposalPayload {
  opportunity: ID
  amount: string | number
  sentDate: string
  outcome: ProposalOutcome
  decidedOn?: string | null
  notes: string
}
