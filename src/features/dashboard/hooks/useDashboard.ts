import { useQuery } from '@tanstack/react-query'

import { queryKeys } from '@/lib/queryKeys'
import { dashboardService, reportService } from '@/services'
import type { BidReportParams } from '@/types'

/** One request drives the whole dashboard, so the page never waterfalls. */
export function useDashboardQuery() {
  return useQuery({
    queryKey: queryKeys.dashboard.summary(),
    queryFn: () => dashboardService.summary(),
    staleTime: 30_000,
  })
}

export function useCrmHomeQuery() {
  return useQuery({
    queryKey: queryKeys.crmHome(),
    queryFn: () => reportService.crmHome(),
    staleTime: 60_000,
  })
}

export function useCrmReportQuery(params: { goingColdDays?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.reports.crm(params),
    queryFn: () => reportService.crm(params),
    staleTime: 60_000,
  })
}

export function useBidReportQuery(params: BidReportParams = {}) {
  return useQuery({
    queryKey: queryKeys.reports.bidding(params),
    queryFn: () => reportService.bidding(params),
    staleTime: 60_000,
  })
}
