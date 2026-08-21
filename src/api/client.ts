import axios, {
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'

import { env } from '@/lib/env'
import { tokenStorage } from '@/lib/storage'

import { endpoints } from './endpoints'
import { normalizeError } from './errors'
import { camelizeKeys, decamelizeKeys } from './transform'

declare module 'axios' {
  export interface AxiosRequestConfig {
    /** Skip the Authorization header (login, refresh, password reset). */
    skipAuth?: boolean
    /** Skip snake_case/camelCase translation (file uploads, raw payloads). */
    skipTransform?: boolean
    /** Internal: marks a request that has already been replayed after a token refresh. */
    _isRetry?: boolean
  }
}

/** Broadcast when the refresh token is rejected, so `AuthProvider` can end the session. */
export const UNAUTHORIZED_EVENT = 'forgecrm:unauthorized'

function emitUnauthorized() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT))
  }
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
})

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!config.skipAuth) {
    const token = tokenStorage.getAccessToken()
    if (token) config.headers.set('Authorization', `Bearer ${token}`)
  }

  if (!config.skipTransform) {
    if (config.params) config.params = decamelizeKeys(config.params)
    if (config.data && !(config.data instanceof FormData)) {
      config.data = decamelizeKeys(config.data)
    }
  }

  return config
})

/**
 * Token refresh.
 *
 * A single refresh call is shared by every request that 401s while it is in flight;
 * the rest wait on the same promise and are then replayed once with the new access
 * token. Without this, a dashboard that fires eight parallel queries would trigger eight
 * refreshes and invalidate its own rotating refresh token.
 */
let refreshPromise: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  const refresh = tokenStorage.getRefreshToken()
  if (!refresh) throw new Error('No refresh token available')

  const response = await apiClient.post<{ access: string; refresh?: string }>(
    endpoints.auth.refresh,
    { refresh },
    { skipAuth: true, _isRetry: true },
  )

  const access = response.data.access
  if (!access) throw new Error('Refresh response did not include an access token')

  // SimpleJWT with ROTATE_REFRESH_TOKENS returns a new refresh token too.
  if (response.data.refresh) {
    tokenStorage.set({ access, refresh: response.data.refresh }, tokenStorage.isPersistent())
  } else {
    tokenStorage.setAccessToken(access)
  }

  return access
}

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    if (!response.config.skipTransform && response.data) {
      response.data = camelizeKeys(response.data)
    }
    return response
  },
  async (error: unknown) => {
    const axiosError = axios.isAxiosError(error) ? error : null
    const config = axiosError?.config as InternalAxiosRequestConfig | undefined
    const status = axiosError?.response?.status

    const canRetry =
      status === 401 &&
      config &&
      !config._isRetry &&
      !config.skipAuth &&
      Boolean(tokenStorage.getRefreshToken())

    if (canRetry) {
      try {
        refreshPromise ??= refreshAccessToken().finally(() => {
          refreshPromise = null
        })
        const access = await refreshPromise

        config._isRetry = true
        config.headers.set('Authorization', `Bearer ${access}`)
        // The body was already transformed on the first pass; don't transform it twice.
        config.skipTransform = true
        const replayed = await apiClient.request(config)
        replayed.data = camelizeKeys(replayed.data)
        return replayed
      } catch {
        tokenStorage.clear()
        emitUnauthorized()
        return Promise.reject(normalizeError(error))
      }
    }

    if (status === 401 && !config?.skipAuth) {
      tokenStorage.clear()
      emitUnauthorized()
    }

    return Promise.reject(normalizeError(error))
  },
)

/**
 * Thin wrapper used by every service: returns the response body and guarantees the
 * thrown value is always an `ApiError`.
 */
export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await apiClient.request<T>(config)
    return response.data
  } catch (error) {
    throw normalizeError(error)
  }
}

export const http = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'GET' }),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'POST', data }),
  put: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'PUT', data }),
  patch: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'PATCH', data }),
  delete: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, url, method: 'DELETE' }),
}
