import type { AuthTokens } from '@/types'

const ACCESS_TOKEN_KEY = 'forgecrm.access'
const REFRESH_TOKEN_KEY = 'forgecrm.refresh'
const THEME_KEY = 'forgecrm.theme'
const SIDEBAR_KEY = 'forgecrm.sidebar-collapsed'

/**
 * Token persistence.
 *
 * Tokens live in `localStorage` when "remember me" is used and in `sessionStorage`
 * otherwise, so a shared workstation drops the session on tab close. Reads always check
 * both. If the backend later moves to httpOnly refresh cookies, only this module and the
 * axios refresh call need to change.
 */
function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(key, value)
  } catch {
    /* Storage disabled (private mode / quota) — the session simply won't persist. */
  }
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  } catch {
    /* no-op */
  }
}

export const tokenStorage = {
  getAccessToken(): string | null {
    return safeGet(localStorage, ACCESS_TOKEN_KEY) ?? safeGet(sessionStorage, ACCESS_TOKEN_KEY)
  },

  getRefreshToken(): string | null {
    return safeGet(localStorage, REFRESH_TOKEN_KEY) ?? safeGet(sessionStorage, REFRESH_TOKEN_KEY)
  },

  set(tokens: AuthTokens, persist: boolean): void {
    this.clear()
    const storage = persist ? localStorage : sessionStorage
    safeSet(storage, ACCESS_TOKEN_KEY, tokens.access)
    safeSet(storage, REFRESH_TOKEN_KEY, tokens.refresh)
  },

  setAccessToken(access: string): void {
    // Keep the token in whichever storage already holds the session.
    const storage = safeGet(localStorage, REFRESH_TOKEN_KEY) ? localStorage : sessionStorage
    safeSet(storage, ACCESS_TOKEN_KEY, access)
  },

  clear(): void {
    safeRemove(ACCESS_TOKEN_KEY)
    safeRemove(REFRESH_TOKEN_KEY)
  },

  isPersistent(): boolean {
    return safeGet(localStorage, REFRESH_TOKEN_KEY) !== null
  },
}

export const preferenceStorage = {
  getTheme(): 'light' | 'dark' | 'system' | null {
    const value = safeGet(localStorage, THEME_KEY)
    return value === 'light' || value === 'dark' || value === 'system' ? value : null
  },
  setTheme(value: 'light' | 'dark' | 'system'): void {
    safeSet(localStorage, THEME_KEY, value)
  },
  getSidebarCollapsed(): boolean {
    return safeGet(localStorage, SIDEBAR_KEY) === 'true'
  },
  setSidebarCollapsed(value: boolean): void {
    safeSet(localStorage, SIDEBAR_KEY, String(value))
  },
}
