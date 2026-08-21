import { HardHat, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'

import { UserAvatar } from '@/components/common/UserAvatar'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { env } from '@/lib/env'
import { can } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'
import { useAppDispatch, useAppSelector, useCurrentUser } from '@/store/hooks'
import { toggleSidebar } from '@/store/slices/uiSlice'

import { NAV_GROUPS, type NavItem } from './navigation'

interface SidebarBadges {
  myOverdue?: number
  callQueue?: number
  unreadNotifications?: number
}

interface AppSidebarProps {
  badges: SidebarBadges
  /** Inside the mobile sheet the rail is always expanded and never collapsible. */
  variant?: 'fixed' | 'sheet'
  onNavigate?: () => void
}

/**
 * Primary navigation. Collapses to an icon rail on smaller desktops (state persisted),
 * and is rendered expanded inside a sheet on mobile.
 */
export function AppSidebar({ badges, variant = 'fixed', onNavigate }: AppSidebarProps) {
  const dispatch = useAppDispatch()
  const collapsedPreference = useAppSelector((state) => state.ui.sidebarCollapsed)
  const user = useCurrentUser()

  const collapsed = variant === 'fixed' && collapsedPreference

  const badgeFor = (item: NavItem) => (item.badge ? badges[item.badge] : undefined)

  const renderItem = (item: NavItem) => {
    if (!can(user, item.resource, 'view')) return null

    const count = badgeFor(item)
    const link = (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          cn(
            'flex h-9 items-center gap-3 rounded-md px-2.5 text-sm text-muted-foreground transition-colors',
            'hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
            isActive && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
            collapsed && 'justify-center px-0',
          )
        }
      >
        <item.icon className="size-4 shrink-0" aria-hidden="true" />
        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
        {!collapsed && count !== undefined && count > 0 && (
          <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive tabular-nums">
            {count > 99 ? '99+' : count}
          </span>
        )}
        {collapsed && count !== undefined && count > 0 && (
          <span className="sr-only">{count} pending</span>
        )}
      </NavLink>
    )

    if (!collapsed) return link

    return (
      <Tooltip key={item.to}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <div
      className={cn(
        'flex h-full flex-col border-r border-sidebar-border bg-sidebar',
        variant === 'fixed' && 'transition-[width] duration-150',
        variant === 'fixed' && (collapsed ? 'w-16' : 'w-60'),
        variant === 'sheet' && 'w-full border-r-0',
      )}
    >
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-border px-3">
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"
          aria-hidden="true"
        >
          <HardHat className="size-4" />
        </span>
        {!collapsed && (
          <span className="truncate font-semibold tracking-tight">{env.appName}</span>
        )}
        {variant === 'fixed' && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="ml-auto"
            onClick={() => dispatch(toggleSidebar())}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
        )}
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto p-2 scrollbar-thin">
        {NAV_GROUPS.map((group, index) => {
          const items = group.items.map(renderItem).filter(Boolean)
          if (items.length === 0) return null

          return (
            <div key={group.label || `group-${index}`} className="mb-4 last:mb-0">
              {group.label && !collapsed && (
                <h2 className="px-2.5 pb-1 text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
                  {group.label}
                </h2>
              )}
              {group.label && collapsed && index > 0 && (
                <div className="mx-2 mb-2 border-t border-sidebar-border" aria-hidden="true" />
              )}
              <div className="flex flex-col gap-0.5">{items}</div>
            </div>
          )
        })}
      </nav>

      <div className="shrink-0 border-t border-sidebar-border p-2">
        <NavLink
          to={paths.settings}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex h-9 items-center gap-3 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
              isActive && 'bg-sidebar-accent font-medium text-sidebar-accent-foreground',
              collapsed && 'justify-center px-0',
            )
          }
        >
          <Settings className="size-4 shrink-0" aria-hidden="true" />
          {!collapsed && 'Settings'}
        </NavLink>

        {user && (
          <div
            className={cn(
              'mt-2 flex items-center gap-2 rounded-md bg-muted/60 p-2',
              collapsed && 'justify-center bg-transparent p-1',
            )}
          >
            <UserAvatar user={user} size={collapsed ? 'sm' : 'md'} />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium">{user.fullName}</p>
                <p className="truncate text-[11px] text-muted-foreground">{user.role}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
