import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { createEntityHooks } from '@/hooks/createEntityHooks'
import { queryKeys } from '@/lib/queryKeys'
import { toast } from '@/lib/toast'
import {
  bidderActivityService,
  bidderService,
  callQueueService,
  declineReasonService,
  packageService,
  projectService,
} from '@/services'
import type {
  Bidder,
  BidderPayload,
  BiddingProject,
  BiddingProjectPayload,
  CallQueueParams,
  DeclineBidderPayload,
  ID,
  LogBidderActivityPayload,
  MarkBidExpectedPayload,
  MarkBidReceivedPayload,
  Package,
  PackagePayload,
} from '@/types'

// ------------------------------------------------------------------- projects
const projectHooks = createEntityHooks<BiddingProject, BiddingProjectPayload>({
  service: projectService,
  keys: queryKeys.projects,
  label: 'Project',
  relatedKeys: () => [queryKeys.packages.all(), queryKeys.reports.all()],
})

export const useProjectsQuery = projectHooks.useList
export const useProjectQuery = projectHooks.useDetail
export const useCreateProject = projectHooks.useCreate
export const useUpdateProject = projectHooks.useUpdate
export const useArchiveProject = projectHooks.useArchive

export function useProjectOptions() {
  return useQuery({
    queryKey: queryKeys.projects.options(),
    queryFn: () => projectService.options(),
    staleTime: 60_000,
  })
}

// ------------------------------------------------------------------- packages
const packageHooks = createEntityHooks<Package, PackagePayload>({
  service: packageService,
  keys: queryKeys.packages,
  label: 'Package',
  relatedKeys: () => [queryKeys.projects.all(), queryKeys.bidders.all()],
})

export const usePackagesQuery = packageHooks.useList
export const usePackageQuery = packageHooks.useDetail
export const useCreatePackage = packageHooks.useCreate
export const useUpdatePackage = packageHooks.useUpdate
export const useArchivePackage = packageHooks.useArchive

export function usePackageOptions(projectId: ID | undefined) {
  return useQuery({
    queryKey: queryKeys.packages.options(projectId ?? ''),
    queryFn: () => packageService.optionsForProject(projectId!),
    enabled: Boolean(projectId),
    staleTime: 60_000,
  })
}

// -------------------------------------------------------------------- bidders
const bidderHooks = createEntityHooks<Bidder, BidderPayload>({
  service: bidderService,
  keys: queryKeys.bidders,
  label: 'Bidder',
  relatedKeys: () => [
    queryKeys.packages.all(),
    queryKeys.projects.all(),
    queryKeys.reports.all(),
  ],
})

export const useBiddersQuery = bidderHooks.useList
export const useBidderQuery = bidderHooks.useDetail
export const useCreateBidder = bidderHooks.useCreate
export const useUpdateBidder = bidderHooks.useUpdate
export const useArchiveBidder = bidderHooks.useArchive

export function useBidderActivitiesQuery(bidderId: ID | undefined) {
  return useQuery({
    queryKey: queryKeys.bidders.activities(bidderId ?? ''),
    queryFn: () =>
      bidderActivityService.list({
        pageSize: 100,
        filters: { bidder: bidderId! },
        ordering: '-occurredAt',
      }),
    enabled: Boolean(bidderId),
  })
}

export function useDeclineReasonOptions() {
  return useQuery({
    queryKey: queryKeys.declineReasons(),
    queryFn: () => declineReasonService.options(),
    staleTime: 30 * 60_000,
  })
}

/**
 * Cache refresh shared by every bidder action. Each one can move the status, close a
 * task, change the call queue and shift the report totals, so they all invalidate the
 * same set.
 */
function useAfterBidderAction() {
  const queryClient = useQueryClient()
  return (bidder: Bidder) => {
    queryClient.setQueryData(queryKeys.bidders.detail(bidder.id), bidder)
    void queryClient.invalidateQueries({ queryKey: queryKeys.bidders.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.packages.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.projects.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all() })
    void queryClient.invalidateQueries({ queryKey: ['call-queue'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all() })
    void queryClient.invalidateQueries({ queryKey: queryKeys.reports.all() })
  }
}

export function useLogBidderActivity() {
  const afterAction = useAfterBidderAction()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload: LogBidderActivityPayload }) =>
      bidderService.logActivity(id, payload),
    onSuccess: (result) => {
      afterAction(result.bidder)
      toast.success(
        'Activity logged',
        result.appliedStatus ? `Status set to ${result.appliedStatus}.` : undefined,
      )
    },
    onError: (error) => toast.error(error, 'Could not log the activity.'),
  })
}

export function useMarkBidExpected() {
  const afterAction = useAfterBidderAction()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload?: MarkBidExpectedPayload }) =>
      bidderService.markBidExpected(id, payload),
    onSuccess: (bidder) => {
      afterAction(bidder)
      toast.success('Marked as bid expected')
    },
    onError: (error) => toast.error(error, 'Could not update the bidder.'),
  })
}

export function useMarkBidReceived() {
  const afterAction = useAfterBidderAction()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload?: MarkBidReceivedPayload }) =>
      bidderService.markBidReceived(id, payload),
    onSuccess: (result) => {
      afterAction(result.bidder)
      toast.success(
        'Bid received',
        result.followUpsClosed > 0
          ? `${result.followUpsClosed} open follow-up${result.followUpsClosed === 1 ? '' : 's'} closed.`
          : undefined,
      )
    },
    onError: (error) => toast.error(error, 'Could not record the bid.'),
  })
}

export function useDeclineBidder() {
  const afterAction = useAfterBidderAction()

  return useMutation({
    mutationFn: ({ id, payload }: { id: ID; payload: DeclineBidderPayload }) =>
      bidderService.decline(id, payload),
    onSuccess: (result) => {
      afterAction(result.bidder)
      toast.success(
        'Bidder declined',
        result.followUpsClosed > 0
          ? `${result.followUpsClosed} open follow-up${result.followUpsClosed === 1 ? '' : 's'} closed.`
          : undefined,
      )
    },
    onError: (error) => toast.error(error, 'Could not record the decline.'),
  })
}

export function useChangeBidderStatus() {
  const afterAction = useAfterBidderAction()

  return useMutation({
    mutationFn: ({ id, status, note }: { id: ID; status: string; note?: string }) =>
      bidderService.changeStatus(id, status, note),
    onSuccess: (bidder) => {
      afterAction(bidder)
      toast.success(`Status set to ${bidder.status}`)
    },
    onError: (error) => toast.error(error, 'Could not change the status.'),
  })
}

// ----------------------------------------------------------------- call queue
export function useCallQueueQuery(params: CallQueueParams = {}) {
  return useQuery({
    queryKey: queryKeys.callQueue(params),
    queryFn: () => callQueueService.list(params),
    // The queue is the coordinator's working list, so keep it fresh.
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  })
}
