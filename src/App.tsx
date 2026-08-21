import { useEffect } from 'react'

import { AppRoutes } from '@/routes/AppRoutes'
import { useAppDispatch } from '@/store/hooks'
import { bootstrapSession } from '@/store/slices/authSlice'

/**
 * Restores the session before the router renders anything.
 *
 * Until the bootstrap resolves, `ProtectedRoute` holds on a loading screen, so a page
 * refresh on a deep link never flashes the sign-in page for an authenticated user.
 */
export function App() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    void dispatch(bootstrapSession())
  }, [dispatch])

  return <AppRoutes />
}
