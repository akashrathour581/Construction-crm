import { FileQuestion } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { isApiError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { useBreadcrumbLabel } from '@/components/layout/Breadcrumbs'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { DetailSkeleton } from './Skeletons'

interface DetailPageShellProps {
  isLoading: boolean
  isError: boolean
  error?: unknown
  onRetry?: () => void
  /** Record name — drives the breadcrumb trail and the document title. */
  recordLabel: string | undefined
  /** Where "back to list" points when the record does not exist. */
  backTo: string
  backLabel: string
  children: ReactNode
}

/**
 * Wraps every detail route with the same loading, error and not-found handling, and
 * publishes the record's name to the breadcrumb bar once it is known.
 */
export function DetailPageShell({
  isLoading,
  isError,
  error,
  onRetry,
  recordLabel,
  backTo,
  backLabel,
  children,
}: DetailPageShellProps) {
  useBreadcrumbLabel(recordLabel)
  useDocumentTitle(recordLabel)

  if (isLoading) return <DetailSkeleton />

  // A 404 is a different situation from a broken request: the record is gone, not the API.
  if (isError && isApiError(error) && error.status === 404) {
    return (
      <EmptyState
        icon={FileQuestion}
        title="This record no longer exists"
        description="It may have been deleted or merged into another record."
        action={
          <Button asChild variant="outline">
            <Link to={backTo}>{backLabel}</Link>
          </Button>
        }
      />
    )
  }

  if (isError) return <ErrorState error={error} onRetry={onRetry} />

  return <div className="flex flex-col gap-5">{children}</div>
}
