/**
 * Single source of truth for configuration.
 *
 * Values are resolved in this order:
 *   1. `window.__APP_CONFIG__` — written by the Docker entrypoint at container start,
 *      so one built image can be pointed at any Django host.
 *   2. `import.meta.env` — Vite build-time variables from `.env` files.
 *   3. Safe defaults.
 */
function readRuntime(key: keyof NonNullable<Window['__APP_CONFIG__']>): string | undefined {
  if (typeof window === 'undefined') return undefined
  const value = window.__APP_CONFIG__?.[key]
  // The entrypoint writes literal placeholders when a variable is unset; ignore those.
  return value && !value.startsWith('${') ? value : undefined
}

function readString(key: 'VITE_API_BASE_URL' | 'VITE_APP_NAME', fallback: string): string {
  return readRuntime(key) ?? import.meta.env[key] ?? fallback
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '')
}

export const env = {
  /** Base URL of the Django REST API, e.g. `http://localhost:8000/api`. */
  apiBaseUrl: stripTrailingSlash(readString('VITE_API_BASE_URL', '/api')),
  appName: readString('VITE_APP_NAME', 'ForgeCRM'),
  isProduction: import.meta.env.PROD,
  isDevelopment: import.meta.env.DEV,
} as const
