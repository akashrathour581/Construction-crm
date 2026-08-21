import type { ID } from '@/types'

/**
 * Every route in the application. Detail routes are functions so no component builds a
 * URL by string concatenation.
 */
export const paths = {
  login: '/login',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',

  dashboard: '/dashboard',
  tasks: '/tasks',

  // ------------------------------------------------------------------ sales CRM
  crmHome: '/crm',
  directory: '/directory',
  companies: '/companies',
  company: (id: ID) => `/companies/${id}`,
  contacts: '/contacts',
  contact: (id: ID) => `/contacts/${id}`,
  opportunities: '/opportunities',
  opportunity: (id: ID) => `/opportunities/${id}`,
  interactions: '/interactions',
  proposals: '/proposals',
  crmReports: '/reports/crm',

  // -------------------------------------------------------------- bid follow-up
  callQueue: '/call-queue',
  projects: '/projects',
  project: (id: ID) => `/projects/${id}`,
  package: (id: ID) => `/packages/${id}`,
  bidder: (id: ID) => `/bidders/${id}`,
  /** The shared directory, filtered to bid parties (Module 15). */
  subcontractors: '/subcontractors',
  bidReports: '/reports/bidding',

  // ------------------------------------------------------------------ workspace
  notifications: '/notifications',
  settings: '/settings',
  forbidden: '/forbidden',
} as const
