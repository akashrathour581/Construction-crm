import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type { BidReport, BidReportParams, CrmHomeSummary, CrmReport, DashboardSummary } from '@/types'

export const dashboardService = {
  /** One call for the whole dashboard, scoped to the signed-in user. */
  summary(): Promise<DashboardSummary> {
    return http.get<DashboardSummary>(endpoints.dashboard)
  },
}

export const reportService = {
  crmHome(): Promise<CrmHomeSummary> {
    return http.get<CrmHomeSummary>(endpoints.crmHome)
  },

  crm(params: { goingColdDays?: number; activityDays?: number } = {}): Promise<CrmReport> {
    return http.get<CrmReport>(endpoints.reports.crm, { params })
  },

  bidding(params: BidReportParams = {}): Promise<BidReport> {
    return http.get<BidReport>(endpoints.reports.bidding, { params })
  },
}
