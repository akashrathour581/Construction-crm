import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react'

import { isApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ErrorStateProps {
  error: unknown
  onRetry?: () => void
  className?: string
  size?: 'default' | 'sm'
}

/**
 * Failure state for any query. Distinguishes "you are offline" from "the server said no",
 * because the useful next action is different for each.
 */
export function ErrorState({ error, onRetry, className, size = 'default' }: ErrorStateProps) {
  const apiError = isApiError(error) ? error : null
  const isNetwork = apiError?.isNetworkError ?? false
  const isForbidden = apiError?.status === 403
  const Icon = isNetwork ? WifiOff : AlertTriangle

  const title = isNetwork
    ? 'Cannot reach the server'
    : isForbidden
      ? 'You do not have access to this'
      : 'Something went wrong'

  const description =
    apiError?.message ??
    (error instanceof Error ? error.message : 'An unexpected error occurred.')

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-md border border-destructive/25 bg-destructive/5 px-6 text-center',
        size === 'default' ? 'min-h-64 py-10' : 'min-h-40 py-6',
        className,
      )}
    >
      <Icon className="mb-3 size-7 text-destructive" strokeWidth={1.5} aria-hidden="true" />
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-muted-foreground">{description}</p>
      {onRetry && !isForbidden && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw />
          Try again
        </Button>
      )}
    </div>
  )
}
