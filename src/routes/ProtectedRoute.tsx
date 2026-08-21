import { HardHat } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { env } from '@/lib/env'
import { useAuthStatus } from '@/store/hooks'

import { paths } from './paths'

/** Full-page hold while the stored refresh token is exchanged for the current user. */
function SessionLoading() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-3"
      role="status"
      aria-live="polite"
    >
      <span className="flex size-10 animate-pulse items-center justify-center rounded-md bg-primary text-primary-foreground">
        <HardHat className="size-5" />
      </span>
      <p className="text-sm text-muted-foreground">Restoring your {env.appName} session…</p>
    </div>
  )
}

/**
 * Gate for every authenticated route.
 *
 * The attempted path is passed along so the user lands where they were going after
 * signing in, rather than always being dumped on the dashboard.
 */
export function ProtectedRoute() {
  const status = useAuthStatus()
  const location = useLocation()

  if (status === 'bootstrapping') return <SessionLoading />

  if (status === 'unauthenticated') {
    return (
      <Navigate
        to={paths.login}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return <Outlet />
}

/** Keeps a signed-in user off the sign-in and password pages. */
export function PublicOnlyRoute() {
  const status = useAuthStatus()

  if (status === 'bootstrapping') return <SessionLoading />
  if (status === 'authenticated') return <Navigate to={paths.dashboard} replace />

  return <Outlet />
}
