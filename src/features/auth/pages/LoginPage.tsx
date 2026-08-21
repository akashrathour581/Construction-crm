import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { CheckboxField, TextField } from '@/components/common/FormFields'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { loginSchema, type LoginFormValues } from '@/schemas/auth'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { acknowledgeSessionExpiry, clearAuthError, login } from '@/store/slices/authSlice'

export default function LoginPage() {
  useDocumentTitle('Sign in')

  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { loginPending, error, sessionExpired } = useAppSelector((state) => state.auth)
  const [showPassword, setShowPassword] = useState(false)

  /** Where the user was heading before the guard bounced them here. */
  const redirectTo =
    (location.state as { from?: string } | null)?.from ?? paths.dashboard

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: true },
  })

  // A stale error from a previous attempt should not greet the next visit.
  useEffect(() => {
    return () => {
      dispatch(clearAuthError())
    }
  }, [dispatch])

  const onSubmit = async (values: LoginFormValues) => {
    dispatch(acknowledgeSessionExpiry())
    const result = await dispatch(login(values))
    if (login.fulfilled.match(result)) {
      navigate(redirectTo, { replace: true })
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use your work account to access the workspace.
        </p>
      </div>

      {sessionExpired && (
        <Alert variant="warning" className="mb-4">
          <AlertCircle />
          <AlertDescription className="text-foreground">
            Your session expired. Sign in again to continue.
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle />
          <AlertDescription className="text-foreground">{error}</AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <TextField
            control={form.control}
            name="email"
            label="Work email"
            type="email"
            required
            autoComplete="username"
            placeholder="you@abcconstruction.com"
          />

          <div className="relative">
            <TextField
              control={form.control}
              name="password"
              label="Password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              // Sits over the input; offset accounts for the label row above it.
              className="absolute top-6.5 right-1"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </Button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <CheckboxField
              control={form.control}
              name="rememberMe"
              label="Keep me signed in"
            />
            <Link
              to={paths.forgotPassword}
              className="text-xs font-medium text-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" className="w-full" disabled={loginPending}>
            {loginPending && <Loader2 className="animate-spin" />}
            Sign in
          </Button>
        </form>
      </Form>
    </div>
  )
}
