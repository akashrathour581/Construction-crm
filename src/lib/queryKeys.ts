import type {
  BidReportParams,
  CallQueueParams,
  DirectoryParams,
  ID,
  ListParams,
} from '@/types'

/**
 * Centralised TanStack Query keys.
 *
 * Every list key ends with its params so filters and pages cache separately, and every
 * entity has a stable prefix (`['companies']`) that a mutation can invalidate wholesale
 * without knowing which filters are currently on screen.
 */
export const queryKeys = {
  auth: {
    currentUser: () => ['auth', 'me'] as const,
    meta: () => ['auth', 'meta'] as const,
  },
  users: {
    all: () => ['users'] as const,
    list: (params?: ListParams) => ['users', 'list', params ?? {}] as const,
    options: () => ['users', 'options'] as const,
  },

  dashboard: {
    all: () => ['dashboard'] as const,
    summary: () => ['dashboard', 'summary'] as const,
  },
  crmHome: () => ['crm-home'] as const,
  reports: {
    all: () => ['reports'] as const,
    crm: (params?: object) => ['reports', 'crm', params ?? {}] as const,
    bidding: (params?: BidReportParams) => ['reports', 'bidding', params ?? {}] as const,
  },

  companies: {
    all: () => ['companies'] as const,
    list: (params?: ListParams) => ['companies', 'list', params ?? {}] as const,
    detail: (id: ID) => ['companies', 'detail', id] as const,
    options: (type?: string) => ['companies', 'options', type ?? 'all'] as const,
  },
  contacts: {
    all: () => ['contacts'] as const,
    list: (params?: ListParams) => ['contacts', 'list', params ?? {}] as const,
    detail: (id: ID) => ['contacts', 'detail', id] as const,
    options: (companyId?: ID) => ['contacts', 'options', companyId ?? 'all'] as const,
  },
  trades: () => ['trades'] as const,
  directory: {
    all: () => ['directory'] as const,
    list: (params?: DirectoryParams) => ['directory', 'list', params ?? {}] as const,
    search: (term: string) => ['directory', 'search', term] as const,
  },

  opportunities: {
    all: () => ['opportunities'] as const,
    list: (params?: ListParams) => ['opportunities', 'list', params ?? {}] as const,
    detail: (id: ID) => ['opportunities', 'detail', id] as const,
    options: () => ['opportunities', 'options'] as const,
  },
  interactions: {
    all: () => ['interactions'] as const,
    list: (params?: ListParams) => ['interactions', 'list', params ?? {}] as const,
    timeline: (scope: object) => ['interactions', 'timeline', scope] as const,
  },
  tasks: {
    all: () => ['tasks'] as const,
    list: (params?: ListParams) => ['tasks', 'list', params ?? {}] as const,
    detail: (id: ID) => ['tasks', 'detail', id] as const,
    counts: (scope?: string) => ['tasks', 'counts', scope ?? 'mine'] as const,
  },
  proposals: {
    all: () => ['proposals'] as const,
    list: (params?: ListParams) => ['proposals', 'list', params ?? {}] as const,
    detail: (id: ID) => ['proposals', 'detail', id] as const,
  },

  projects: {
    all: () => ['projects'] as const,
    list: (params?: ListParams) => ['projects', 'list', params ?? {}] as const,
    detail: (id: ID) => ['projects', 'detail', id] as const,
    options: () => ['projects', 'options'] as const,
  },
  packages: {
    all: () => ['packages'] as const,
    list: (params?: ListParams) => ['packages', 'list', params ?? {}] as const,
    detail: (id: ID) => ['packages', 'detail', id] as const,
    options: (projectId: ID) => ['packages', 'options', projectId] as const,
  },
  bidders: {
    all: () => ['bidders'] as const,
    list: (params?: ListParams) => ['bidders', 'list', params ?? {}] as const,
    detail: (id: ID) => ['bidders', 'detail', id] as const,
    activities: (bidderId: ID) => ['bidders', 'activities', bidderId] as const,
  },
  declineReasons: () => ['decline-reasons'] as const,
  callQueue: (params?: CallQueueParams) => ['call-queue', params ?? {}] as const,

  notifications: {
    all: () => ['notifications'] as const,
    list: (params?: ListParams) => ['notifications', 'list', params ?? {}] as const,
    unreadCount: () => ['notifications', 'unread-count'] as const,
    preferences: () => ['notifications', 'preferences'] as const,
  },
} as const
