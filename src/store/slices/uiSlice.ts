import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

import { preferenceStorage } from '@/lib/storage'

export type ThemeMode = 'light' | 'dark' | 'system'

export interface UiState {
  /** Desktop rail state — persisted, because it is a workspace preference. */
  sidebarCollapsed: boolean
  /** Tablet/mobile drawer — transient, always closed on load. */
  mobileNavOpen: boolean
  globalSearchOpen: boolean
  theme: ThemeMode
}

const initialState: UiState = {
  sidebarCollapsed: preferenceStorage.getSidebarCollapsed(),
  mobileNavOpen: false,
  globalSearchOpen: false,
  theme: preferenceStorage.getTheme() ?? 'system',
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed
    },
    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.sidebarCollapsed = action.payload
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload
    },
    setGlobalSearchOpen(state, action: PayloadAction<boolean>) {
      state.globalSearchOpen = action.payload
    },
    setTheme(state, action: PayloadAction<ThemeMode>) {
      state.theme = action.payload
    },
  },
})

export const {
  toggleSidebar,
  setSidebarCollapsed,
  setMobileNavOpen,
  setGlobalSearchOpen,
  setTheme,
} = uiSlice.actions

export const uiReducer = uiSlice.reducer
