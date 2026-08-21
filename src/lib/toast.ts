import { toast as sonner } from 'sonner'

import { errorMessage } from '@/api/errors'

/**
 * The single notification API for the app.
 *
 * Components never import `sonner` directly — routing everything through here keeps the
 * wording, duration and error-extraction behaviour consistent, and makes swapping the
 * toast library a one-file change.
 */
export const toast = {
  success(message: string, description?: string) {
    sonner.success(message, { description })
  },

  info(message: string, description?: string) {
    sonner.info(message, { description })
  },

  warning(message: string, description?: string) {
    sonner.warning(message, { description })
  },

  /** Accepts a thrown value so callers can pass a caught error straight through. */
  error(error: unknown, fallback = 'Something went wrong. Please try again.') {
    sonner.error(typeof error === 'string' ? error : errorMessage(error, fallback))
  },

  /** Destructive confirmations and "record saved" states that offer an undo. */
  action(message: string, actionLabel: string, onAction: () => void) {
    sonner(message, { action: { label: actionLabel, onClick: onAction } })
  },

  dismissAll() {
    sonner.dismiss()
  },
}
