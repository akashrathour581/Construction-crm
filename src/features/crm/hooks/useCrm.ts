import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'

import { createEntityHooks } from '@/hooks/createEntityHooks'
import { queryKeys } from '@/lib/queryKeys'
import { toast } from '@/lib/toast'
import {
  interactionService,
  opportunityService,
  proposalService,
  taskService,
  type InteractionScope,
} from '@/services'
import type {
  ChangeOpportunityStatusPayload,
  CompleteTaskPayload,
  ID,
  Interaction,
  InteractionPayload,
  InteractionType,
  ListParams,
  Opportunity,
  OpportunityPayload,
  Proposal,
  ProposalPayload,
  Task,
  TaskPayload,
  TransferToBiddingPayload,
} from '@/types'

// ---------------------------------------------------------------- opportunities
const opportunityHooks = createEntityHooks<Opportunity, OpportunityPayload>({
  service: opportunityService,
  keys: queryKeys.opportunities,
  label: 'Opportunity',
  relatedKeys: () => [queryKeys.dashboard.all(), queryKeys.crmHome(), queryKeys.reports.all()],
})

export const useOpportunitiesQuery = opportunityHooks.useList
export const useOpportunityQuery = opportunityHooks.useDetail
export const useCreateOpportunity = opportunityHooks.useCreate
export const useUpdateOpportunity = opportunityHooks.useUpdate
export const useArchiveOpportunity = opportunityHooks.useArchive

export function useOpportunityOptions() {
  return useQuery({
    queryKey: queryKeys.opportunities.options(),
    queryFn: () => opportunityService.options(),
    staleTime: 60_000,
  })
}

/**
 * Status changes hit a dedicated endpoint that also writes the timeline entry, so the
 * interaction cache has to be refreshed alongside the opportunity.
 */
export function useChangeOpportunityStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload: ChangeOpportunityStatusPayload }) =>
      opportunityService.changeStatus(id, payload),
    onSuccess: (opportunity) => {
      queryClient.setQueryData(queryKeys.opportunities.detail(opportunity.id), opportunity)
      void queryClient.invalidateQueries({ queryKey: queryKeys.opportunities.all() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.interactions.all() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.crmHome() })
      toast.success(`Moved to ${opportunity.status}`)
    },
    onError: (error) => toast.error(error, 'Could not change the status.'),
  })
}

export function useTransferToBidding() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload?: TransferToBiddingPayload }) =>
      opportunityService.transferToBidding(id, payload),
    onSuccess: (project) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.opportunities.all() })
      toast.success('Transferred to Bid Follow-up', project.name)
    },
    onError: (error) => toast.error(error, 'Could not transfer this opportunity.'),
  })
}

// ----------------------------------------------------------------- interactions
const TIMELINE_PAGE_SIZE = 20

/**
 * A record's timeline, paged newest-first. Infinite paging rather than numbered pages:
 * the user wants "a bit more history", not page 4 of 9.
 */
export function useTimelineQuery(scope: InteractionScope, type?: InteractionType) {
  return useInfiniteQuery({
    queryKey: queryKeys.interactions.timeline({ ...scope, type: type ?? 'all' }),
    queryFn: ({ pageParam }) =>
      interactionService.timeline(scope, {
        page: pageParam,
        pageSize: TIMELINE_PAGE_SIZE,
        filters: type ? { interactionType: type } : undefined,
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.hasNext ? lastPage.page + 1 : undefined),
    staleTime: 30_000,
  })
}

export function useInteractionsQuery(params: ListParams) {
  return useQuery({
    queryKey: queryKeys.interactions.list(params),
    queryFn: () => interactionService.list(params),
    placeholderData: (previous) => previous,
  })
}

/**
 * One interaction can appear on the company, contact and opportunity timelines at once,
 * so a write invalidates the whole tree rather than trying to track each affected key.
 */
function useInvalidateInteractions() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.interactions.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.crmHome() })
  }
}

export function useLogInteraction() {
  const invalidate = useInvalidateInteractions()

  return useMutation({
    mutationFn: (payload: InteractionPayload) => interactionService.create(payload),
    onSuccess: (interaction: Interaction) => {
      invalidate()
      toast.success('Interaction logged', interaction.subject || undefined)
    },
    onError: (error) => toast.error(error, 'Could not save the interaction.'),
  })
}

export function useUpdateInteraction() {
  const invalidate = useInvalidateInteractions()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload: Partial<InteractionPayload> }) =>
      interactionService.update(id, payload),
    onSuccess: () => {
      invalidate()
      toast.success('Interaction updated')
    },
    onError: (error) => toast.error(error, 'Could not update the interaction.'),
  })
}

export function useDeleteInteraction() {
  const invalidate = useInvalidateInteractions()

  return useMutation({
    mutationFn: (id: ID) => interactionService.remove(id),
    onSuccess: () => {
      invalidate()
      toast.success('Interaction removed')
    },
    onError: (error) => toast.error(error, 'Could not remove the interaction.'),
  })
}

// ------------------------------------------------------------------------ tasks
const taskHooks = createEntityHooks<Task, TaskPayload>({
  service: taskService,
  keys: queryKeys.tasks,
  label: 'Task',
  relatedKeys: () => [
    queryKeys.dashboard.all(),
    queryKeys.crmHome(),
    queryKeys.callQueue(),
    queryKeys.opportunities.all(),
  ],
})

export const useTasksQuery = taskHooks.useList
export const useTaskQuery = taskHooks.useDetail
export const useCreateTask = taskHooks.useCreate
export const useUpdateTask = taskHooks.useUpdate
export const useArchiveTask = taskHooks.useArchive

export function useTaskCountsQuery(scope: 'mine' | 'team' | 'all' = 'mine') {
  return useQuery({
    queryKey: queryKeys.tasks.counts(scope),
    queryFn: () => taskService.counts({ scope }),
    staleTime: 30_000,
  })
}

function useInvalidateTasks() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.crmHome() })
    void queryClient.invalidateQueries({ queryKey: ['call-queue'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.bidders.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.opportunities.all() })
  }
}

export function useCompleteTask() {
  const invalidate = useInvalidateTasks()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload?: CompleteTaskPayload }) =>
      taskService.complete(id, payload),
    onSuccess: (_task, variables) => {
      invalidate()
      toast.success(
        'Task completed',
        variables.payload?.nextDueDate ? 'Next follow-up scheduled.' : undefined,
      )
    },
    onError: (error) => toast.error(error, 'Could not complete the task.'),
  })
}

export function useRescheduleTask() {
  const invalidate = useInvalidateTasks()

  return useMutation({
    mutationFn: ({ id, dueDate, dueTime }: { id: ID; dueDate: string; dueTime?: string | null }) =>
      taskService.reschedule(id, dueDate, dueTime),
    onSuccess: () => {
      invalidate()
      toast.success('Task rescheduled')
    },
    onError: (error) => toast.error(error, 'Could not reschedule the task.'),
  })
}

export function useReassignTask() {
  const invalidate = useInvalidateTasks()

  return useMutation({
    mutationFn: ({ id, assignedTo }: { id: ID; assignedTo: ID }) =>
      taskService.reassign(id, assignedTo),
    onSuccess: () => {
      invalidate()
      toast.success('Task reassigned')
    },
    onError: (error) => toast.error(error, 'Could not reassign the task.'),
  })
}

// -------------------------------------------------------------------- proposals
const proposalHooks = createEntityHooks<Proposal, ProposalPayload>({
  service: proposalService,
  keys: queryKeys.proposals,
  label: 'Proposal',
  relatedKeys: () => [
    queryKeys.opportunities.all(),
    queryKeys.interactions.all(),
    queryKeys.crmHome(),
  ],
})

export const useProposalsQuery = proposalHooks.useList
export const useProposalQuery = proposalHooks.useDetail
export const useCreateProposal = proposalHooks.useCreate
export const useUpdateProposal = proposalHooks.useUpdate
export const useArchiveProposal = proposalHooks.useArchive
