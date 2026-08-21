import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'

import { TextField } from '@/components/common/FormFields'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/schemas/auth'
import { authService } from '@/services/authService'
import { applyServerErrors } from '@/utils/forms'

export default function ForgotPasswordPage() {
  useDocumentTitle('Reset your password')

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: ForgotPasswordFormValues) => authService.forgotPassword(values.email),
    onError: (error) => applyServerErrors(form, error),
  })

  // Success is reported the same way whether or not the address exists — telling the
  // caller which emails are registered would leak the staff list.
  if (mutation.isSuccess) {
    return (
      <div>
        <Alert variant="success">
          <CheckCircle2 />
          <AlertTitle>Check your email</AlertTitle>
          <AlertDescription>
            If an account exists for {form.getValues('email')}, a reset link is on its way. The
            link expires in 30 minutes.
          </AlertDescription>
        </Alert>
        <Button asChild variant="ghost" size="sm" className="mt-5">
          <Link to={paths.login}>
            <ArrowLeft />
            Back to sign in
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Reset your password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter your work email and we will send you a link to set a new password.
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
            name="email"
            label="Work email"
            type="email"
            required
            autoComplete="username"
            placeholder="you@abcconstruction.com"
          />

          <Button type="submit" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" />}
            Send reset link
          </Button>
        </form>
      </Form>

      <Button asChild variant="ghost" size="sm" className="mt-5">
        <Link to={paths.login}>
          <ArrowLeft />
          Back to sign in
        </Link>
      </Button>
    </div>
  )
}
