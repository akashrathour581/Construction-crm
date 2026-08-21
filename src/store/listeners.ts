import { createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'

import { preferenceStorage } from '@/lib/storage'

import {
  PREFERENCES_STORAGE_KEY,
  resetTable,
  setDensity,
  setPageSize,
  toggleColumn,
} from './slices/preferencesSlice'
import { setSidebarCollapsed, setTheme, toggleSidebar } from './slices/uiSlice'

/**
 * Persistence side effects.
 *
 * Keeping writes here rather than inside reducers leaves the reducers pure (and easy to
 * test) while still saving preferences the moment they change.
 */
export const listenerMiddleware = createListenerMiddleware()

listenerMiddleware.startListening({
  matcher: isAnyOf(toggleSidebar, setSidebarCollapsed),
  effect: (_action, api) => {
    const state = api.getState() as { ui: { sidebarCollapsed: boolean } }
    preferenceStorage.setSidebarCollapsed(state.ui.sidebarCollapsed)
  },
})

listenerMiddleware.startListening({
  actionCreator: setTheme,
  effect: (action) => {
    preferenceStorage.setTheme(action.payload)
  },
})

listenerMiddleware.startListening({
  matcher: isAnyOf(setDensity, toggleColumn, setPageSize, resetTable),
  effect: (_action, api) => {
    const state = api.getState() as { preferences: unknown }
    try {
      localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(state.preferences))
    } catch {
      /* Storage unavailable — preferences simply do not persist. */
    }
  },
})
