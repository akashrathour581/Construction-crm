import { HardHat } from 'lucide-react'
import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'

import { ThemeSync } from '@/components/layout/ThemeSync'
import { Skeleton } from '@/components/ui/skeleton'
import { env } from '@/lib/env'

/**
 * Shell for the unauthenticated pages. Deliberately plain — this is an internal tool, so
 * the sign-in screen states what the product is and gets out of the way.
 */
export function AuthLayout() {
  return (
    <>
      <ThemeSync />
      <div className="flex min-h-screen flex-col lg:flex-row">
        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
          <div className="w-full max-w-sm">
            <div className="mb-8 flex items-center gap-2.5">
              <span
                className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground"
                aria-hidden="true"
              >
                <HardHat className="size-5" />
              </span>
              <div>
                <p className="text-base font-semibold tracking-tight">{env.appName}</p>
                <p className="text-xs text-muted-foreground">Construction CRM &amp; Bid Management</p>
              </div>
            </div>

            <Suspense fallback={<Skeleton className="h-80 w-full" />}>
              <Outlet />
            </Suspense>
          </div>
        </div>

        {/* Context panel: hidden below `lg` so the form owns small screens entirely. */}
        <aside className="hidden border-l border-border bg-muted/40 lg:flex lg:w-[42%] lg:flex-col lg:justify-center lg:px-14">
          <blockquote className="max-w-md">
            <p className="text-lg leading-relaxed font-medium text-balance">
              Every call, quote and stage change in one place — from first lead to signed
              contract.
            </p>
            <footer className="mt-6 space-y-3 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Sales CRM</span> — clients,
                companies, contacts, opportunities and projects, each with a full activity
                history.
              </p>
              <p>
                <span className="font-medium text-foreground">Bid Follow-up</span> — subcontractor
                and vendor outreach, quote levelling and a chase queue that never drops a
                package.
              </p>
              <p>
                <span className="font-medium text-foreground">One shared directory</span> — the
                same address book across both.
              </p>
            </footer>
          </blockquote>
        </aside>
      </div>
    </>
  )
}
