import type { Capability, Role, User } from '@/types'

/**
 * Client-side permission checks.
 *
 * The capability list comes from the server on sign-in (`User.capabilities`), so this
 * module never re-implements the matrix — it only reads it. That removes any chance of
 * the UI and the API disagreeing about what a role can do.
 *
 * **These checks decide what the UI offers, not what is allowed.** Every write is
 * re-checked server-side in `apps/core/permissions.py`.
 */
export const RESOURCES = [
  'dashboard',
  'companies',
  'contacts',
  'opportunities',
  'interactions',
  'tasks',
  'proposals',
  'projects',
  'packages',
  'bidders',
  'reports',
  'notifications',
] as const

export type Resource = (typeof RESOURCES)[number]

export const ACTIONS = ['view', 'create', 'edit', 'archive'] as const

export type Action = (typeof ACTIONS)[number]

export function hasCapability(
  user: Pick<User, 'capabilities'> | null | undefined,
  capability: Capability,
): boolean {
  if (!user?.capabilities) return false
  return user.capabilities.includes(capability)
}

export function can(
  user: Pick<User, 'capabilities'> | null | undefined,
  resource: Resource,
  action: Action,
): boolean {
  return hasCapability(user, `${resource}:${action}`)
}

/** "Can this user change anything on this resource?" */
export function canManage(
  user: Pick<User, 'capabilities'> | null | undefined,
  resource: Resource,
): boolean {
  return can(user, resource, 'create') || can(user, resource, 'edit')
}

export const canViewFinancials = (user: Pick<User, 'capabilities'> | null | undefined) =>
  hasCapability(user, 'financial:view')

export const canViewConfidential = (user: Pick<User, 'capabilities'> | null | undefined) =>
  hasCapability(user, 'confidential:view')

export const canManageUsers = (user: Pick<User, 'capabilities'> | null | undefined) =>
  hasCapability(user, 'users:manage')

export const canExport = (user: Pick<User, 'capabilities'> | null | undefined) =>
  hasCapability(user, 'data:export')

/**
 * Roles allowed to see other people's queues. Mirrors `TEAM_VISIBILITY_ROLES` on the
 * server; the API rejects `?scope=team` for anyone else regardless.
 */
const TEAM_VISIBILITY_ROLES: Role[] = [
  'Owner',
  'Admin',
  'Operations Coordinator',
  'Project Manager',
  'Preconstruction Manager',
]

export function canViewTeam(user: Pick<User, 'role'> | null | undefined): boolean {
  return Boolean(user && TEAM_VISIBILITY_ROLES.includes(user.role))
}

/** Route → the capability needed to open it, used by `RoleGuard`. */
export const ROUTE_RESOURCE: Record<string, Resource> = {
  '/dashboard': 'dashboard',
  '/tasks': 'tasks',
  '/crm': 'opportunities',
  '/directory': 'companies',
  '/companies': 'companies',
  '/contacts': 'contacts',
  '/opportunities': 'opportunities',
  '/interactions': 'interactions',
  '/proposals': 'proposals',
  '/projects': 'projects',
  '/bidders': 'bidders',
  '/call-queue': 'bidders',
  '/reports': 'reports',
  '/notifications': 'notifications',
}
