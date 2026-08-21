import { configureStore } from '@reduxjs/toolkit'

import { UNAUTHORIZED_EVENT } from '@/api/client'

import { listenerMiddleware } from './listeners'
import { authReducer, sessionExpired } from './slices/authSlice'
import { preferencesReducer } from './slices/preferencesSlice'
import { uiReducer } from './slices/uiSlice'

/**
 * Redux Toolkit owns client state only — session, layout and table preferences.
 * Server data stays in TanStack Query so there is exactly one cache per record and no
 * hand-written synchronisation between the two.
 */
export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    preferences: preferencesReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: { ignoredActions: ['auth/logout/fulfilled'] } })
      .prepend(listenerMiddleware.middleware),
})

// The axios interceptor cannot import the store (circular), so it broadcasts instead.
if (typeof window !== 'undefined') {
  window.addEventListener(UNAUTHORIZED_EVENT, () => {
    if (store.getState().auth.status === 'authenticated') {
      store.dispatch(sessionExpired())
    }
  })
}

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
