import { AxiosError } from 'axios'

import type { ApiError } from '@/types'

const GENERIC_MESSAGE = 'Something went wrong. Please try again.'

const STATUS_MESSAGES: Record<number, string> = {
  400: 'Some of the submitted information is invalid.',
  401: 'Your session has expired. Please sign in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested record could not be found.',
  409: 'This record was changed by someone else. Reload and try again.',
  422: 'Some of the submitted information is invalid.',
  429: 'Too many requests. Please wait a moment and retry.',
  500: 'The server encountered an error. Our team has been notified.',
  502: 'The server is unavailable. Please try again shortly.',
  503: 'The server is unavailable. Please try again shortly.',
}

/**
 * DRF returns validation errors as `{ field: ["message"] }`, non-field errors under
 * `detail` / `non_field_errors`, and SimpleJWT adds a `code`. This normalises all of
 * those into one shape so components never branch on the transport.
 */
function extractFieldErrors(data: unknown): Record<string, string[]> | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined

  const entries = Object.entries(data as Record<string, unknown>)
    .filter(([key]) => key !== 'detail' && key !== 'code')
    .map(([key, value]): [string, string[]] => {
      if (Array.isArray(value)) return [key, value.map((item) => String(item))]
      if (typeof value === 'string') return [key, [value]]
      return [key, [GENERIC_MESSAGE]]
    })

  return entries.length > 0 ? Object.fromEntries(entries) : undefined
}

function extractMessage(data: unknown, status: number): string {
  if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) return data

  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>
    if (typeof record.detail === 'string') return record.detail

    const nonField = record.nonFieldErrors ?? record.non_field_errors
    if (Array.isArray(nonField) && nonField.length > 0) return String(nonField[0])

    const first = Object.values(record).find(
      (value) => Array.isArray(value) && value.length > 0 && typeof value[0] === 'string',
    ) as string[] | undefined
    if (first) return first[0]
  }

  return STATUS_MESSAGES[status] ?? GENERIC_MESSAGE
}

export function normalizeError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    if (!error.response) {
      const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      return {
        status: 0,
        message: timedOut
          ? 'The request timed out. Check your connection and try again.'
          : 'Cannot reach the server. Check your connection and try again.',
        code: error.code,
        isNetworkError: true,
      }
    }

    const { status, data } = error.response
    return {
      status,
      message: extractMessage(data, status),
      fieldErrors: status === 400 || status === 422 ? extractFieldErrors(data) : undefined,
      code:
        data && typeof data === 'object' && 'code' in data
          ? String((data as Record<string, unknown>).code)
          : undefined,
      isNetworkError: false,
    }
  }

  if (error instanceof Error) {
    return { status: 0, message: error.message || GENERIC_MESSAGE, isNetworkError: false }
  }

  return { status: 0, message: GENERIC_MESSAGE, isNetworkError: false }
}

export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'message' in error &&
    'isNetworkError' in error
  )
}

/** Message safe to show in a toast for any thrown value. */
export function errorMessage(error: unknown, fallback = GENERIC_MESSAGE): string {
  if (isApiError(error)) return error.message
  if (error instanceof Error) return error.message
  return fallback
}
