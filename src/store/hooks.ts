import { useDispatch, useSelector } from 'react-redux'

import {
  can,
  canExport,
  canManageUsers,
  canViewConfidential,
  canViewFinancials,
  canViewTeam,
  hasCapability,
  type Action,
  type Resource,
} from '@/lib/permissions'

import type { AppDispatch, RootState } from './index'

/** Typed replacements for the raw react-redux hooks. Always use these. */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()

export function useCurrentUser() {
  return useAppSelector((state) => state.auth.user)
}

export function useAuthStatus() {
  return useAppSelector((state) => state.auth.status)
}

/**
 * Role-based UI gate: `usePermission('bidders', 'create')`.
 *
 * Reads the capability list the server sent at sign-in, so the UI can never grant more
 * than the API allows. The API re-checks every write regardless.
 */
export function usePermission(resource: Resource, action: Action): boolean {
  return useAppSelector((state) => can(state.auth.user, resource, action))
}

/** For cross-cutting capabilities like `financial:view` that are not resource CRUD. */
export function useCapability(capability: string): boolean {
  return useAppSelector((state) => hasCapability(state.auth.user, capability))
}

export function useCanViewFinancials(): boolean {
  return useAppSelector((state) => canViewFinancials(state.auth.user))
}

export function useCanViewConfidential(): boolean {
  return useAppSelector((state) => canViewConfidential(state.auth.user))
}

export function useCanViewTeam(): boolean {
  return useAppSelector((state) => canViewTeam(state.auth.user))
}

export function useCanManageUsers(): boolean {
  return useAppSelector((state) => canManageUsers(state.auth.user))
}

export function useCanExport(): boolean {
  return useAppSelector((state) => canExport(state.auth.user))
}

export function useTablePreference(tableId: string) {
  return useAppSelector(
    (state) => state.preferences.tables[tableId] ?? { hiddenColumns: [], pageSize: 25 },
  )
}
