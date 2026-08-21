import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { TextField } from '@/components/common/FormFields'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { resetPasswordSchema, type ResetPasswordFormValues } from '@/schemas/auth'
import { authService } from '@/services/authService'
import { applyServerErrors } from '@/utils/forms'

export default function ResetPasswordPage() {
  useDocumentTitle('Set a new password')

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  // Django's password-reset emails carry the encoded user id and a signed token.
  const uid = searchParams.get('uid') ?? ''
  const token = searchParams.get('token') ?? ''
  const hasValidLink = Boolean(uid && token)

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: ResetPasswordFormValues) =>
      authService.resetPassword({ uid, token, password: values.password }),
    onSuccess: () => {
      setTimeout(() => navigate(paths.login, { replace: true }), 2500)
    },
    onError: (error) => applyServerErrors(form, error),
  })

  if (!hasValidLink) {
    return (
      <div>
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>This reset link is not valid</AlertTitle>
          <AlertDescription>
            The link is incomplete or has already been used. Request a new one to continue.
          </AlertDescription>
        </Alert>
        <Button asChild className="mt-5 w-full">
          <Link to={paths.forgotPassword}>Request a new link</Link>
        </Button>
      </div>
    )
  }

  if (mutation.isSuccess) {
    return (
      <div>
        <Alert variant="success">
          <CheckCircle2 />
          <AlertTitle>Password updated</AlertTitle>
          <AlertDescription>
            You can now sign in with your new password. Taking you to the sign-in page…
          </AlertDescription>
        </Alert>
        <Button asChild variant="outline" className="mt-5 w-full">
          <Link to={paths.login}>Go to sign in</Link>
        </Button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Set a new password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose a password of at least 8 characters, including a letter and a number.
        </p>
      </div>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          className="space-y-4"
          noValidate
        >
          <TextField
            control={form.control}
            name="password"
            label="New password"
            type="password"
            required
            autoComplete="new-password"
          />
          <TextField
            control={form.control}
            name="confirmPassword"
            label="Confirm new password"
            type="password"
            required
            autoComplete="new-password"
          />

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" />}
            Update password
          </Button>
        </form>
      </Form>
    </div>
  )
}
