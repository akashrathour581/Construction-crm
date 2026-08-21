import { useQueryClient } from '@tanstack/react-query'
import { ChevronDown, LogOut, Monitor, Moon, Settings, Sun, User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { UserAvatar } from '@/components/common/UserAvatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { paths } from '@/routes/paths'
import { useAppDispatch, useAppSelector, useCurrentUser } from '@/store/hooks'
import { logout } from '@/store/slices/authSlice'
import { setTheme, type ThemeMode } from '@/store/slices/uiSlice'

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export function UserMenu() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = useCurrentUser()
  const theme = useAppSelector((state) => state.ui.theme)

  const signOut = async () => {
    await dispatch(logout())
    // Drop every cached record so the next user never sees the previous one's data.
    queryClient.clear()
    navigate(paths.login, { replace: true })
  }

  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 px-1.5" aria-label="Account menu">
          <UserAvatar user={user} size="sm" />
          <span className="hidden max-w-32 truncate text-sm lg:inline">{user.firstName}</span>
          <ChevronDown className="hidden size-3 text-muted-foreground lg:inline" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="normal-case">
          <span className="block truncate text-sm font-medium text-foreground">
            {user.fullName}
          </span>
          <span className="block truncate text-xs font-normal text-muted-foreground">
            {user.email}
          </span>
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            {user.role} · {user.jobTitle}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={() => navigate(`${paths.settings}?tab=profile`)}>
          <User />
          Your profile
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => navigate(paths.settings)}>
          <Settings />
          Settings
        </DropdownMenuItem>

        <DropdownMenuSeparator />
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        {THEME_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onSelect={(event) => {
              event.preventDefault()
              dispatch(setTheme(option.value))
            }}
          >
            <option.icon />
            {option.label}
            {theme === option.value && (
              <span className="ml-auto text-xs text-muted-foreground">Active</span>
            )}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={signOut}>
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
