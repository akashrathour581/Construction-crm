import { useEffect } from 'react'
import { useBeforeUnload } from 'react-router-dom'

/**
 * Warns before losing edits.
 *
 * Covers the browser-level exit (tab close, reload) via `beforeunload`. In-app navigation
 * is handled where it matters — dialogs confirm on close, and page forms use
 * `ConfirmDialog` — because React Router's data-router blocker is not available on the
 * component-based router this app uses.
 */
export function useUnsavedChangesWarning(isDirty: boolean): void {
  useBeforeUnload(
    (event) => {
      if (!isDirty) return
      event.preventDefault()
      event.returnValue = ''
    },
    { capture: true },
  )

  useEffect(() => {
    if (!isDirty) return
    // Marks the document so an automated test or a wrapper can detect pending edits.
    document.body.dataset.unsavedChanges = 'true'
    return () => {
      delete document.body.dataset.unsavedChanges
    }
  }, [isDirty])
}
