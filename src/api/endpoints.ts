import type { ID } from '@/types'

/**
 * Every URL the frontend knows about, in one file.
 *
 * Paths mirror the Django URLconf exactly (DRF router convention: plural collection,
 * trailing slash, custom actions as sub-paths), so a rename on the backend is a one-line
 * change here.
 */
const collection = (name: string) => ({
  list: `/${name}/`,
  create: `/${name}/`,
  detail: (id: ID) => `/${name}/${id}/`,
  update: (id: ID) => `/${name}/${id}/`,
  remove: (id: ID) => `/${name}/${id}/`,
  archive: (id: ID) => `/${name}/${id}/archive/`,
  restore: (id: ID) => `/${name}/${id}/restore/`,
})

export const endpoints = {
  auth: {
    login: '/auth/login/',
    refresh: '/auth/token/refresh/',
    logout: '/auth/logout/',
    me: '/auth/me/',
    changePassword: '/auth/password/change/',
    forgotPassword: '/auth/password/reset/',
    resetPassword: '/auth/password/reset/confirm/',
  },

  meta: '/meta/',
  audit: '/audit/',

  users: {
    ...collection('users'),
    options: '/users/options/',
    manage: (id: ID) => `/users/${id}/manage/`,
    setActive: (id: ID) => `/users/${id}/set_active/`,
  },

  // ------------------------------------------------------------------ directory
  companies: {
    ...collection('companies'),
    options: '/companies/options/',
  },
  contacts: collection('contacts'),
  trades: { list: '/trades/' },
  directory: {
    list: '/directory/',
    search: '/directory/search/',
  },

  // ------------------------------------------------------------------ sales CRM
  opportunities: {
    ...collection('opportunities'),
    options: '/opportunities/options/',
    changeStatus: (id: ID) => `/opportunities/${id}/change_status/`,
    transferToBidding: (id: ID) => `/opportunities/${id}/transfer_to_bidding/`,
  },
  interactions: collection('interactions'),
  tasks: {
    ...collection('tasks'),
    counts: '/tasks/counts/',
    complete: (id: ID) => `/tasks/${id}/complete/`,
    reschedule: (id: ID) => `/tasks/${id}/reschedule/`,
    reassign: (id: ID) => `/tasks/${id}/reassign/`,
  },
  proposals: collection('proposals'),

  // -------------------------------------------------------------- bid follow-up
  projects: collection('projects'),
  packages: collection('packages'),
  bidders: {
    ...collection('bidders'),
    logActivity: (id: ID) => `/bidders/${id}/log_activity/`,
    markBidExpected: (id: ID) => `/bidders/${id}/mark_bid_expected/`,
    markBidReceived: (id: ID) => `/bidders/${id}/mark_bid_received/`,
    decline: (id: ID) => `/bidders/${id}/decline/`,
    changeStatus: (id: ID) => `/bidders/${id}/change_status/`,
  },
  bidderActivities: collection('bidder-activities'),
  declineReasons: { list: '/decline-reasons/' },
  callQueue: { list: '/call-queue/' },

  // --------------------------------------------------------- dashboards & reports
  dashboard: '/dashboard/',
  crmHome: '/crm/home/',
  reports: {
    crm: '/reports/crm/',
    bidding: '/reports/bidding/',
  },

  // ------------------------------------------------------------- notifications
  notifications: {
    ...collection('notifications'),
    unreadCount: '/notifications/unread-count/',
    markRead: (id: ID) => `/notifications/${id}/read/`,
    markAllRead: '/notifications/read-all/',
    preferences: '/notifications/preferences/',
  },
} as const
