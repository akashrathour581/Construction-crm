import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type {
  BiddingProject,
  ChangeOpportunityStatusPayload,
  CompleteTaskPayload,
  ID,
  Interaction,
  InteractionPayload,
  InteractionScopeKind,
  ListParams,
  Opportunity,
  OpportunityPayload,
  Page,
  Proposal,
  ProposalPayload,
  SelectOption,
  Task,
  TaskCounts,
  TaskPayload,
  TransferToBiddingPayload,
} from '@/types'

import { createCrudService } from './createCrudService'

export const opportunityService = {
  ...createCrudService<Opportunity, OpportunityPayload>(endpoints.opportunities),

  async options(): Promise<SelectOption[]> {
    const rows = await http.get<Array<{ id: ID; name: string }>>(endpoints.opportunities.options)
    return rows.map((row) => ({ value: row.id, label: row.name }))
  },

  /**
   * Status changes go through a dedicated action so the server can write the timeline
   * entry in the same transaction.
   */
  changeStatus(id: ID, payload: ChangeOpportunityStatusPayload): Promise<Opportunity> {
    return http.post<Opportunity>(endpoints.opportunities.changeStatus(id), payload)
  },

  /** Starts a Bid Follow-up project. Financial fields never cross (rule 25.12). */
  transferToBidding(id: ID, payload: TransferToBiddingPayload = {}): Promise<BiddingProject> {
    return http.post<BiddingProject>(endpoints.opportunities.transferToBidding(id), payload)
  },
}

/** Scope for a record-level timeline, e.g. `{ kind: 'company', id: '3' }`. */
export interface InteractionScope {
  kind: InteractionScopeKind
  id: ID
}

export const interactionService = {
  ...createCrudService<Interaction, InteractionPayload>(endpoints.interactions),

  /**
   * Interactions linked to one record. The scope kind becomes the query parameter the
   * backend filters on, which lets one timeline component serve every detail page.
   */
  timeline(scope: InteractionScope, params: ListParams = {}): Promise<Page<Interaction>> {
    return interactionService.list({
      ...params,
      filters: { ...params.filters, [scope.kind]: scope.id },
      ordering: params.ordering ?? '-occurredAt',
    })
  },
}

export const taskService = {
  ...createCrudService<Task, TaskPayload>(endpoints.tasks),

  /** Badge counts for the task tabs, scoped the same way as the list. */
  counts(params: { scope?: string } = {}): Promise<TaskCounts> {
    return http.get<TaskCounts>(endpoints.tasks.counts, { params })
  },

  /** Completes the task and can chain the next follow-up in one call. */
  complete(id: ID, payload: CompleteTaskPayload = {}): Promise<Task> {
    return http.post<Task>(endpoints.tasks.complete(id), payload)
  },

  reschedule(id: ID, dueDate: string, dueTime?: string | null): Promise<Task> {
    return http.post<Task>(endpoints.tasks.reschedule(id), { dueDate, dueTime })
  },

  reassign(id: ID, assignedTo: ID): Promise<Task> {
    return http.post<Task>(endpoints.tasks.reassign(id), { assignedTo })
  },
}

export const proposalService = createCrudService<Proposal, ProposalPayload>(endpoints.proposals)
