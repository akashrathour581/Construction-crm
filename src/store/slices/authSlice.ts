import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'

import { isApiError } from '@/api/errors'
import { tokenStorage } from '@/lib/storage'
import { authService } from '@/services/authService'
import type { LoginPayload, UpdateProfilePayload, User } from '@/types'

/**
 * Session state.
 *
 * The signed-in user is client session state, not cached server data, so it lives in
 * Redux rather than TanStack Query — one authoritative copy that guards, layouts and
 * permission checks can all read synchronously.
 */
export type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated'

export interface AuthState {
  user: User | null
  status: AuthStatus
  /** Separate from `status` so a failed login does not look like a signed-out session. */
  loginPending: boolean
  error: string | null
  /** Set when a session ends because the refresh token was rejected, not by choice. */
  sessionExpired: boolean
}

const initialState: AuthState = {
  user: null,
  status: 'bootstrapping',
  loginPending: false,
  error: null,
  sessionExpired: false,
}

const message = (error: unknown, fallback: string) =>
  isApiError(error) ? error.message : error instanceof Error ? error.message : fallback

/** Restores the session on a hard refresh by exchanging the stored token for the user. */
export const bootstrapSession = createAsyncThunk<User | null>(
  'auth/bootstrap',
  async (_, { rejectWithValue }) => {
    if (!tokenStorage.getRefreshToken()) return null
    try {
      return await authService.me()
    } catch (error) {
      tokenStorage.clear()
      return rejectWithValue(message(error, 'Could not restore your session.'))
    }
  },
)

export const login = createAsyncThunk<User, LoginPayload, { rejectValue: string }>(
  'auth/login',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await authService.login(payload)
      tokenStorage.set(
        { access: response.access, refresh: response.refresh },
        payload.rememberMe ?? false,
      )
      // The user object carries the capability list the whole UI gates on.
      return response.user
    } catch (error) {
      return rejectWithValue(message(error, 'Unable to sign in. Please try again.'))
    }
  },
)

export const logout = createAsyncThunk('auth/logout', async () => {
  await authService.logout(tokenStorage.getRefreshToken())
  tokenStorage.clear()
})

export const updateProfile = createAsyncThunk<User, UpdateProfilePayload, { rejectValue: string }>(
  'auth/updateProfile',
  async (payload, { rejectWithValue }) => {
    try {
      return await authService.updateProfile(payload)
    } catch (error) {
      return rejectWithValue(message(error, 'Could not save your profile.'))
    }
  },
)

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /** Dispatched by the axios interceptor when a refresh attempt is rejected. */
    sessionExpired(state) {
      state.user = null
      state.status = 'unauthenticated'
      state.sessionExpired = true
      state.error = null
    },
    clearAuthError(state) {
      state.error = null
    },
    acknowledgeSessionExpiry(state) {
      state.sessionExpired = false
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(bootstrapSession.pending, (state) => {
        state.status = 'bootstrapping'
      })
      .addCase(bootstrapSession.fulfilled, (state, action: PayloadAction<User | null>) => {
        state.user = action.payload
        state.status = action.payload ? 'authenticated' : 'unauthenticated'
      })
      .addCase(bootstrapSession.rejected, (state) => {
        state.user = null
        state.status = 'unauthenticated'
      })
      .addCase(login.pending, (state) => {
        state.loginPending = true
        state.error = null
        state.sessionExpired = false
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loginPending = false
        state.user = action.payload
        state.status = 'authenticated'
      })
      .addCase(login.rejected, (state, action) => {
        state.loginPending = false
        state.error = action.payload ?? 'Unable to sign in. Please try again.'
        state.status = 'unauthenticated'
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null
        state.status = 'unauthenticated'
        state.error = null
        state.sessionExpired = false
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.user = action.payload
      })
  },
})

export const { sessionExpired, clearAuthError, acknowledgeSessionExpiry } = authSlice.actions
export const authReducer = authSlice.reducer
