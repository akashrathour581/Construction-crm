import { Navigate, Outlet } from 'react-router-dom'

import type { Action, Resource } from '@/lib/permissions'
import { usePermission } from '@/store/hooks'

import { paths } from './paths'

interface RoleGuardProps {
  resource: Resource
  action?: Action
}

/**
 * Route-level permission check.
 *
 * The backend is still the authority — this only stops a user from opening a page whose
 * data they would be refused anyway, so they get a clear message instead of a wall of
 * 403 errors.
 */
export function RoleGuard({ resource, action = 'view' }: RoleGuardProps) {
  const allowed = usePermission(resource, action)

  if (!allowed) return <Navigate to={paths.forbidden} replace />

  return <Outlet />
}
