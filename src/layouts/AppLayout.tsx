import { Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { AppHeader } from '@/components/layout/AppHeader'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { BreadcrumbProvider } from '@/components/layout/Breadcrumbs'
import { GlobalSearch } from '@/components/layout/GlobalSearch'
import { MobileTabBar } from '@/components/layout/MobileTabBar'
import { ThemeSync } from '@/components/layout/ThemeSync'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { TooltipProvider } from '@/components/ui/tooltip'
import { env } from '@/lib/env'
import { useCallQueueQuery } from '@/features/bidding/hooks/useBidding'
import { useTaskCountsQuery } from '@/features/crm/hooks/useCrm'
import { useUnreadCountQuery } from '@/features/notifications/hooks/useNotifications'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { setMobileNavOpen } from '@/store/slices/uiSlice'

/**
 * The authenticated shell: fixed sidebar on desktop, a sheet on mobile, sticky header,
 * and a routed content area. Sidebar badges come from live queries so the chase queue and
 * notification counts are always current.
 */
export function AppLayout() {
  const dispatch = useAppDispatch()
  const location = useLocation()
  const mobileNavOpen = useAppSelector((state) => state.ui.mobileNavOpen)

  const { data: taskCounts } = useTaskCountsQuery('mine')
  const { data: unreadNotifications } = useUnreadCountQuery()
  const { data: callQueue } = useCallQueueQuery({ scope: 'mine' })

  const badges = {
    myOverdue: taskCounts?.overdue,
    callQueue: callQueue?.length,
    unreadNotifications,
  }

  return (
    <TooltipProvider delayDuration={300}>
      <ThemeSync />
      <BreadcrumbProvider>
        <div className="flex min-h-screen">
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>

          <aside className="sticky top-0 hidden h-screen shrink-0 md:block">
            <AppSidebar badges={badges} />
          </aside>

          <Sheet open={mobileNavOpen} onOpenChange={(open) => dispatch(setMobileNavOpen(open))}>
            <SheetContent side="left" className="p-0">
              <SheetHeader className="sr-only">
                <SheetTitle>Navigation</SheetTitle>
              </SheetHeader>
              <AppSidebar
                badges={badges}
                variant="sheet"
                onNavigate={() => dispatch(setMobileNavOpen(false))}
              />
            </SheetContent>
          </Sheet>

          <div className="flex min-w-0 flex-1 flex-col">
            <AppHeader />
            <main
              id="main-content"
              className="min-w-0 flex-1 px-3 pt-4 pb-20 md:px-6 md:pt-6 md:pb-8"
            >
              {/* Keyed by route so a crash on one page clears when the user navigates away. */}
              <ErrorBoundary resetKey={location.pathname}>
                <Suspense fallback={<RouteFallback />}>
                  <Outlet />
                </Suspense>
              </ErrorBoundary>
            </main>
          </div>

          <MobileTabBar />
          <GlobalSearch />
        </div>
      </BreadcrumbProvider>
    </TooltipProvider>
  )
}

/** Shown while a lazily-loaded route chunk is downloading. */
function RouteFallback() {
  return (
    <div className="space-y-4" aria-busy="true">
      <span className="sr-only">Loading {env.appName}…</span>
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-4 w-96" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </div>
  )
}
