import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { ReactNode } from 'react'
import { Provider as ReduxProvider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'

import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { Toaster } from '@/components/ui/sonner'
import { env } from '@/lib/env'
import { queryClient } from '@/lib/queryClient'
import { store } from '@/store'

/**
 * Provider stack, outermost first:
 *   ErrorBoundary  — nothing above it can crash the whole tree
 *   Redux          — session and UI state, read by the router guards
 *   QueryClient    — server cache
 *   BrowserRouter  — routing
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <ReduxProvider store={store}>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            {children}
            <Toaster />
          </BrowserRouter>
          {env.isDevelopment && <ReactQueryDevtools initialIsOpen={false} />}
        </QueryClientProvider>
      </ReduxProvider>
    </ErrorBoundary>
  )
}
