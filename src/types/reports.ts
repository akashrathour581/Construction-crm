import type { ID, ISODateString } from './common'
import type { BidderStatus } from './bidding'
import type { OpportunityStatus, Priority, TaskModule, TaskStatus, TaskType } from './crm'

/**
 * Shapes returned by the aggregate endpoints.
 *
 * Every money-derived field is optional: the server omits the key entirely for roles
 * without `financial:view`, so `undefined` means "not permitted", never "zero".
 */

// -------------------------------------------------------------------- dashboard
export interface DashboardTask {
  id: ID
  title: string
  taskType: TaskType
  module: TaskModule
  dueDate: string
  dueTime: string | null
  priority: Priority
  status: TaskStatus
  relatedLabel: string
  assignedTo: string | null
  isOverdue: boolean
  link?: string
}

export interface TeamActivityEntry {
  id: ID
  kind: 'interaction'
  type: string
  subject: string
  user: string
  occurredAt: ISODateString
  relatedLabel: string
  link: string
}

export interface DashboardSummary {
  counts: {
    myOverdue: number
    dueToday: number
    upcoming: number
    openAssignedItems: number
    callQueue: number
  }
  myWorkToday: DashboardTask[]
  overdue: DashboardTask[]
  upcoming: DashboardTask[]
  openOpportunities: number
  recentTeamActivity: TeamActivityEntry[]
  /** Present only for roles with team visibility. */
  team?: {
    overdueTasks: number
    openTasks: number
  }
}

// --------------------------------------------------------------------- CRM home
export interface CrmHomeOpportunityRow {
  id: ID
  name: string
  companyName: string
  status: OpportunityStatus
  bidDueDate: string | null
  lastInteractionAt: ISODateString | null
}

export interface CrmHomeSummary {
  activeBids: number
  pendingProposals: number
  agingProposals: number
  agingThresholdDays: number
  bidsWithoutFollowUp: number
  teamOverdueTasks: number
  opportunitiesWithoutFollowUp: CrmHomeOpportunityRow[]
  recentCommunications: TeamActivityEntry[]
  openPipelineValue?: number
  agingProposalValue?: number
}

// ------------------------------------------------------------------ CRM reports
export interface StatusCount<T extends string = string> {
  status: T
  count: number
}

export interface GoingColdRow {
  id: ID
  name: string
  companyType: string
  owner: string | null
  lastInteractionAt: ISODateString | null
  daysSinceContact: number | null
}

export interface PersonActivityRow {
  userId: ID
  name: string
  interactions: number
}

export interface CrmReport {
  pipelineByStatus: Array<StatusCount<OpportunityStatus>>
  opportunityCounts: { total: number; open: number; won: number; lost: number }
  winLoss: { won: number; lost: number; winRatePercent: number | null }
  proposalCounts: { total: number; pending: number; won: number; lost: number; aging: number }
  opportunitiesWithoutFollowUp: number
  goingColdDays: number
  goingCold: GoingColdRow[]
  activityByTeamMember: PersonActivityRow[]
  pipelineValueByStatus?: Array<{ status: OpportunityStatus; value: number }>
  wonValue?: number
}

// ------------------------------------------------------------------ bid reports
export interface BidReport {
  totalBidders: number
  byStatus: Array<StatusCount<BidderStatus>>
  funnel: {
    notContacted: number
    attempted: number
    contacted: number
    interested: number
    followUpNeeded: number
    bidExpected: number
    bidReceived: number
    declined: number
  }
  totalOutreachAttempts: number
  /** Null until there is enough data to be meaningful. */
  responseRatePercent: number | null
  attemptsPerReceivedBid: number | null
  averageAttempts: number | null
  declineReasons: Array<{ reason: string; count: number }>
  activityByPerson: Array<{ userId: ID; name: string; activities: number }>
  projectsInScope: number
}

export interface BidReportParams {
  project?: ID
  package?: ID
  owner?: ID
  status?: BidderStatus
  dateFrom?: string
  dateTo?: string
}
