import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Component, type ErrorInfo, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { env } from '@/lib/env'

interface Props {
  children: ReactNode
  /** Optional custom fallback; defaults to the standard error panel. */
  fallback?: (error: Error, reset: () => void) => ReactNode
  /** Changing this value resets the boundary — pass the route key to clear on navigation. */
  resetKey?: string
}

interface State {
  error: Error | null
}

/**
 * Catches render-time crashes so one broken widget cannot blank the whole application.
 * API failures are handled by TanStack Query's error states, not here.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidUpdate(previousProps: Props) {
    if (previousProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null })
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Replace with the real reporter (Sentry, etc.) when one is configured.
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  reset = () => this.setState({ error: null })

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (this.props.fallback) return this.props.fallback(error, this.reset)

    return (
      <div
        role="alert"
        className="flex min-h-80 flex-col items-center justify-center rounded-md border border-destructive/25 bg-destructive/5 p-8 text-center"
      >
        <AlertTriangle className="mb-3 size-8 text-destructive" strokeWidth={1.5} />
        <h2 className="text-base font-semibold">This section failed to load</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          An unexpected error stopped this part of the page from rendering. The rest of the
          workspace is unaffected.
        </p>
        {env.isDevelopment && (
          <pre className="mt-4 max-w-full overflow-x-auto rounded-md bg-muted p-3 text-left text-xs text-muted-foreground">
            {error.message}
          </pre>
        )}
        <div className="mt-5 flex gap-2">
          <Button variant="outline" onClick={this.reset}>
            <RefreshCw />
            Try again
          </Button>
          <Button onClick={() => window.location.reload()}>Reload page</Button>
        </div>
      </div>
    )
  }
}
