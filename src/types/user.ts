import type { ID, ISODateString } from './common'

/**
 * Roles mirror `apps/core/permissions.py`. The *authoritative* check is always the
 * server's; the client uses `User.capabilities` (sent on sign-in) to decide what to
 * offer, so the two can never drift.
 */
export const ROLES = [
  'Owner',
  'Admin',
  'Operations Coordinator',
  'Project Manager',
  'Preconstruction Manager',
  'Preconstruction Coordinator',
  'Estimator',
  'Viewer',
] as const

export type Role = (typeof ROLES)[number]

export type UserStatus = 'Active' | 'Invited' | 'Inactive'

/** `"{resource}:{action}"`, e.g. `bidders:create`, `financial:view`. */
export type Capability = string

export interface User {
  id: ID
  email: string
  firstName: string
  lastName: string
  fullName: string
  phone: string
  jobTitle: string
  role: Role
  avatarUrl: string | null
  status: UserStatus
  /** Flat list of everything this user's role permits. Sent by `/auth/me/`. */
  capabilities: Capability[]
  dateJoined: ISODateString
  lastLoginAt: ISODateString | null
}

/** Minimal user shape embedded in other records. */
export interface UserSummary {
  id: ID
  fullName: string
  avatarUrl: string | null
  role?: Role
}

export interface AuthTokens {
  access: string
  refresh: string
}

export interface LoginResponse extends AuthTokens {
  user: User
}

export interface LoginPayload {
  email: string
  password: string
  rememberMe?: boolean
}

export interface UpdateProfilePayload {
  firstName: string
  lastName: string
  phone: string
  jobTitle: string
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}

export interface ResetPasswordPayload {
  uid: string
  token: string
  password: string
}

/** `/api/meta/` — role definitions and tunable business thresholds. */
export interface RoleMeta {
  value: Role
  label: string
  description: string
  capabilities: Capability[]
}

export interface AppMeta {
  roles: RoleMeta[]
  resources: string[]
  actions: string[]
  capabilities: Capability[]
  settings: {
    goingColdDays: number
    proposalAgingDays: number
  }
}
