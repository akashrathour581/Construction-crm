import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type {
  Bidder,
  BidderActionResponse,
  BidderActivity,
  BidderPayload,
  BiddingProject,
  BiddingProjectPayload,
  CallQueueEntry,
  CallQueueParams,
  DeclineBidderPayload,
  DeclineReason,
  DrfPaginated,
  ID,
  LogBidderActivityPayload,
  LogBidderActivityResponse,
  MarkBidExpectedPayload,
  MarkBidReceivedPayload,
  Package,
  PackagePayload,
  SelectOption,
} from '@/types'

import { createCrudService } from './createCrudService'

export const projectService = {
  ...createCrudService<BiddingProject, BiddingProjectPayload>(endpoints.projects),

  async options(): Promise<SelectOption[]> {
    const page = await projectService.list({ pageSize: 200, ordering: 'name' })
    return page.results.map((project) => ({
      value: project.id,
      label: project.projectNumber ? `${project.projectNumber} — ${project.name}` : project.name,
    }))
  },
}

export const packageService = {
  ...createCrudService<Package, PackagePayload>(endpoints.packages),

  async optionsForProject(projectId: ID): Promise<SelectOption[]> {
    const page = await packageService.list({
      pageSize: 200,
      filters: { project: projectId },
      ordering: 'sortOrder',
    })
    return page.results.map((item) => ({ value: item.id, label: item.name }))
  },
}

export const bidderService = {
  ...createCrudService<Bidder, BidderPayload>(endpoints.bidders),

  /**
   * Logs an outreach attempt. The server computes the suggested status from the outcome
   * and returns it alongside what it actually applied, so the UI can show both.
   */
  logActivity(id: ID, payload: LogBidderActivityPayload): Promise<LogBidderActivityResponse> {
    return http.post<LogBidderActivityResponse>(endpoints.bidders.logActivity(id), payload)
  },

  markBidExpected(id: ID, payload: MarkBidExpectedPayload = {}): Promise<Bidder> {
    return http.post<Bidder>(endpoints.bidders.markBidExpected(id), payload)
  },

  /** Records the bid and closes the open chase tasks (rule 25.4). */
  markBidReceived(id: ID, payload: MarkBidReceivedPayload = {}): Promise<BidderActionResponse> {
    return http.post<BidderActionResponse>(endpoints.bidders.markBidReceived(id), payload)
  },

  /** A decline must carry a reason; the server rejects it otherwise (rule 25.6). */
  decline(id: ID, payload: DeclineBidderPayload): Promise<BidderActionResponse> {
    return http.post<BidderActionResponse>(endpoints.bidders.decline(id), payload)
  },

  changeStatus(id: ID, status: string, note = ''): Promise<Bidder> {
    return http.post<Bidder>(endpoints.bidders.changeStatus(id), { status, note })
  },
}

export const bidderActivityService = createCrudService<BidderActivity, never>(
  endpoints.bidderActivities,
)

export const declineReasonService = {
  async list(): Promise<DeclineReason[]> {
    const data = await http.get<DrfPaginated<DeclineReason> | DeclineReason[]>(
      endpoints.declineReasons.list,
    )
    return Array.isArray(data) ? data : data.results
  },

  async options(): Promise<SelectOption[]> {
    const reasons = await declineReasonService.list()
    return reasons.map((reason) => ({ value: reason.id, label: reason.name }))
  },
}

export const callQueueService = {
  /**
   * Who to ring today. The membership rule (due or overdue, and not already answered)
   * lives on the server so every surface agrees on it.
   */
  async list(params: CallQueueParams = {}): Promise<CallQueueEntry[]> {
    const data = await http.get<{ count: number; results: CallQueueEntry[] }>(
      endpoints.callQueue.list,
      { params },
    )
    return data.results
  },
}
