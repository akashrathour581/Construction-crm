import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { Loader2, Monitor, Moon, Sun } from 'lucide-react'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'

import { FormRow, TextField } from '@/components/common/FormFields'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatar } from '@/components/common/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Form } from '@/components/ui/form'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  useNotificationPreferencesQuery,
  useUpdateNotificationPreferences,
} from '@/features/notifications/hooks/useNotifications'
import { useAppMetaQuery } from '@/features/users/hooks/useUsers'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { env } from '@/lib/env'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordFormValues,
  type ProfileFormValues,
} from '@/schemas/auth'
import { authService } from '@/services'
import { useAppDispatch, useAppSelector, useCurrentUser } from '@/store/hooks'
import { updateProfile } from '@/store/slices/authSlice'
import { setDensity } from '@/store/slices/preferencesSlice'
import { setTheme, type ThemeMode } from '@/store/slices/uiSlice'
import { applyServerErrors } from '@/utils/forms'

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Match system', icon: Monitor },
]

const NOTIFICATION_FIELDS = [
  {
    key: 'followUpReminders',
    label: 'Follow-up reminders',
    hint: 'When a follow-up falls due or goes overdue.',
  },
  { key: 'bidEvents', label: 'Bid events', hint: 'Bid due dates, expected bids and receipts.' },
  { key: 'statusChanges', label: 'Status changes', hint: 'When a record you own moves status.' },
  { key: 'assignments', label: 'Assignments', hint: 'When something is assigned to you.' },
  { key: 'emailDigest', label: 'Daily email digest', hint: 'A morning summary of your queue.' },
] as const

export default function SettingsPage() {
  useDocumentTitle('Settings')

  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') ?? 'profile'

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" description="Your profile, security and workspace preferences." />

      <Tabs
        value={tab}
        onValueChange={(value) =>
          setSearchParams((current) => {
            const next = new URLSearchParams(current)
            next.set('tab', value)
            return next
          })
        }
      >
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <ProfileSection />
        </TabsContent>
        <TabsContent value="security">
          <SecuritySection />
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationsSection />
        </TabsContent>
        <TabsContent value="appearance">
          <AppearanceSection />
        </TabsContent>
        <TabsContent value="roles">
          <RolesSection />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ProfileSection() {
  const dispatch = useAppDispatch()
  const user = useCurrentUser()

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: '', lastName: '', phone: '', jobTitle: '' },
  })

  useEffect(() => {
    if (!user) return
    form.reset({
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      jobTitle: user.jobTitle,
    })
  }, [user, form])

  const onSubmit = async (values: ProfileFormValues) => {
    const result = await dispatch(updateProfile(values))
    if (updateProfile.fulfilled.match(result)) {
      toast.success('Profile saved')
      form.reset(values)
    } else {
      toast.error(result.payload ?? 'Could not save your profile.')
    }
  }

  if (!user) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your profile</CardTitle>
        <CardDescription>
          Shown to colleagues on records you own and activity you log.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex items-center gap-3">
          <UserAvatar user={user} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.fullName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {user.email} · {user.role}
            </p>
          </div>
        </div>

        <Separator />

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <FormRow>
              <TextField control={form.control} name="firstName" label="First name" required />
              <TextField control={form.control} name="lastName" label="Last name" required />
            </FormRow>
            <FormRow>
              <TextField control={form.control} name="jobTitle" label="Job title" />
              <TextField control={form.control} name="phone" label="Phone" />
            </FormRow>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => form.reset()}
                disabled={!form.formState.isDirty || form.formState.isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!form.formState.isDirty || form.formState.isSubmitting}
              >
                {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
                Save changes
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

function SecuritySection() {
  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const mutation = useMutation({
    mutationFn: (values: ChangePasswordFormValues) =>
      authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess: () => {
      toast.success('Password updated')
      form.reset()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error)) toast.error(error, 'Could not change your password.')
    },
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>
          Use at least 8 characters, including a letter and a number.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
            className="max-w-md space-y-4"
            noValidate
          >
            <TextField
              control={form.control}
              name="currentPassword"
              label="Current password"
              type="password"
              required
              autoComplete="current-password"
            />
            <TextField
              control={form.control}
              name="newPassword"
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

            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              Update password
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

function NotificationsSection() {
  const { data: preferences, isPending } = useNotificationPreferencesQuery()
  const mutation = useUpdateNotificationPreferences()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notification preferences</CardTitle>
        <CardDescription>
          Choose what raises an alert. Delivery is handled by scheduled jobs on the server.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isPending && <p className="text-sm text-muted-foreground">Loading preferences…</p>}
        {preferences &&
          NOTIFICATION_FIELDS.map((field) => (
            <div
              key={field.key}
              className="flex items-center justify-between gap-4 rounded-md border border-border p-3"
            >
              <div className="min-w-0">
                <Label htmlFor={`notify-${field.key}`} className="text-sm">
                  {field.label}
                </Label>
                <p className="mt-0.5 text-xs text-muted-foreground">{field.hint}</p>
              </div>
              <Switch
                id={`notify-${field.key}`}
                checked={preferences[field.key]}
                onCheckedChange={(checked) => mutation.mutate({ [field.key]: checked })}
                disabled={mutation.isPending}
              />
            </div>
          ))}
      </CardContent>
    </Card>
  )
}

function AppearanceSection() {
  const dispatch = useAppDispatch()
  const theme = useAppSelector((state) => state.ui.theme)
  const density = useAppSelector((state) => state.preferences.density)

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Theme</CardTitle>
          <CardDescription>Applies to this browser only.</CardDescription>
        </CardHeader>
        <CardContent>
          <div role="radiogroup" aria-label="Theme" className="grid gap-2 sm:grid-cols-3">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={theme === option.value}
                onClick={() => dispatch(setTheme(option.value))}
                className={cn(
                  'flex flex-col items-center gap-2 rounded-md border p-4 text-sm transition-colors',
                  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  theme === option.value
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'border-border hover:bg-muted',
                )}
              >
                <option.icon className="size-5" aria-hidden="true" />
                {option.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Table density</CardTitle>
          <CardDescription>How much breathing room record lists get.</CardDescription>
        </CardHeader>
        <CardContent>
          <div role="radiogroup" aria-label="Table density" className="grid gap-2 sm:grid-cols-2">
            {(['comfortable', 'compact'] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={density === option}
                onClick={() => dispatch(setDensity(option))}
                className={cn(
                  'rounded-md border p-4 text-sm capitalize transition-colors',
                  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  density === option
                    ? 'border-primary bg-accent text-accent-foreground'
                    : 'border-border hover:bg-muted',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Environment</CardTitle>
          <CardDescription>Where this workspace is pointed.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">API base URL</p>
            <p className="mt-0.5 font-mono text-xs break-all">{env.apiBaseUrl}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Build</p>
            <p className="mt-0.5 text-sm">{env.isProduction ? 'Production' : 'Development'}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * Read-only view of the permission matrix, served by `/api/meta/` — the same data the
 * API enforces, so this table cannot drift out of date.
 */
function RolesSection() {
  const { data: meta, isPending } = useAppMetaQuery()
  const currentUser = useCurrentUser()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Roles and permissions</CardTitle>
        <CardDescription>
          What each role can do. The server enforces these rules independently of the
          interface.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isPending && <p className="text-sm text-muted-foreground">Loading roles…</p>}

        {meta?.roles.map((role) => (
          <div key={role.value} className="rounded-md border border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium">{role.label}</h3>
              {currentUser?.role === role.value && <Badge variant="muted">Your role</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{role.description}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{role.capabilities.length}</span>{' '}
              capabilities
              {role.capabilities.includes('financial:view') ? ' · can see financials' : ''}
              {role.capabilities.includes('confidential:view') ? ' · can see confidential notes' : ''}
            </p>
          </div>
        ))}

        {meta && (
          <p className="text-xs text-muted-foreground">
            Proposals are flagged as aging after {meta.settings.proposalAgingDays} days;
            companies are “going cold” after {meta.settings.goingColdDays} days without contact.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
