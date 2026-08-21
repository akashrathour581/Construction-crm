import { useEffect } from 'react'

import { env } from '@/lib/env'

/** Keeps the browser tab label in step with the current record or page. */
export function useDocumentTitle(title: string | undefined | null): void {
  useEffect(() => {
    if (!title) return
    const previous = document.title
    document.title = `${title} · ${env.appName}`
    return () => {
      document.title = previous
    }
  }, [title])
}
