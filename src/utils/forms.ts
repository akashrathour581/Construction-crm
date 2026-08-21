import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'

import { isApiError } from '@/api/errors'
import { toCamelCase } from '@/api/transform'

/**
 * Maps DRF validation errors onto React Hook Form fields.
 *
 * The backend answers a 400 with `{ "bid_package": ["This field is required."] }`; this
 * puts that message on the matching form control instead of dropping it into a toast
 * where the user cannot tell which input is wrong.
 *
 * @returns true when at least one message was attached to a field.
 */
export function applyServerErrors<TValues extends FieldValues>(
  form: UseFormReturn<TValues>,
  error: unknown,
): boolean {
  if (!isApiError(error) || !error.fieldErrors) return false

  const knownFields = new Set(Object.keys(form.getValues()))
  let attached = false

  for (const [rawField, messages] of Object.entries(error.fieldErrors)) {
    const field = toCamelCase(rawField)
    const message = messages[0]
    if (!message) continue

    if (knownFields.has(field)) {
      form.setError(field as Path<TValues>, { type: 'server', message })
      attached = true
    } else {
      // Non-field errors (or fields the form does not render) go to the form root so they
      // are still shown rather than silently lost.
      form.setError('root.serverError', { type: 'server', message })
    }
  }

  return attached
}

/** Root-level server error message, if any, for rendering above the form actions. */
export function rootErrorMessage<TValues extends FieldValues>(
  form: UseFormReturn<TValues>,
): string | undefined {
  return form.formState.errors.root?.serverError?.message
}
