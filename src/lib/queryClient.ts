import { QueryClient } from '@tanstack/react-query'

import type { ApiError } from '@/types'

function isApiError(error: unknown): error is ApiError {
  return typeof error === 'object' && error !== null && 'status' in error
}

/**
 * Shared query client.
 *
 * Defaults are tuned for an internal CRM: data is re-fetched when a user comes back to
 * the tab (records change often between colleagues), but not on every mount, and client
 * errors are never retried because retrying a 400/403 just wastes a round trip.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnMount: false,
      retry: (failureCount, error) => {
        if (isApiError(error)) {
          if (error.isNetworkError) return failureCount < 2
          if (error.status >= 400 && error.status < 500) return false
        }
        return failureCount < 2
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
    mutations: {
      retry: false,
    },
  },
})
