import { http } from '@/api/client'
import { endpoints } from '@/api/endpoints'
import type {
  AppMeta,
  AuthTokens,
  ChangePasswordPayload,
  LoginPayload,
  LoginResponse,
  ResetPasswordPayload,
  UpdateProfilePayload,
  User,
} from '@/types'

/**
 * `skipAuth` is set on the endpoints that must not carry (or trigger a refresh of) an
 * access token — otherwise a failed login would recurse through the refresh interceptor.
 */
export const authService = {
  login(payload: LoginPayload): Promise<LoginResponse> {
    return http.post<LoginResponse>(
      endpoints.auth.login,
      { email: payload.email, password: payload.password },
      { skipAuth: true },
    )
  },

  /** Best-effort: the server blacklists the token, the client clears storage regardless. */
  async logout(refresh: string | null): Promise<void> {
    if (!refresh) return
    try {
      await http.post<void>(endpoints.auth.logout, { refresh }, { skipAuth: true })
    } catch {
      /* Signing out must never fail loudly. */
    }
  },

  refresh(refresh: string): Promise<AuthTokens> {
    return http.post<AuthTokens>(endpoints.auth.refresh, { refresh }, { skipAuth: true })
  },

  me(): Promise<User> {
    return http.get<User>(endpoints.auth.me)
  },

  updateProfile(payload: UpdateProfilePayload): Promise<User> {
    return http.patch<User>(endpoints.auth.me, payload)
  },

  changePassword(payload: ChangePasswordPayload): Promise<{ detail: string }> {
    return http.post<{ detail: string }>(endpoints.auth.changePassword, payload)
  },

  forgotPassword(email: string): Promise<{ detail: string }> {
    return http.post<{ detail: string }>(
      endpoints.auth.forgotPassword,
      { email },
      { skipAuth: true },
    )
  },

  resetPassword(payload: ResetPasswordPayload): Promise<{ detail: string }> {
    return http.post<{ detail: string }>(endpoints.auth.resetPassword, payload, {
      skipAuth: true,
    })
  },

  /** Role definitions and tunable thresholds, served from the same matrix the API enforces. */
  meta(): Promise<AppMeta> {
    return http.get<AppMeta>(endpoints.meta)
  },
}
