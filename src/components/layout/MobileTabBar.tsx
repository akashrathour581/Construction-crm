import { NavLink } from 'react-router-dom'

import { can } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { useCurrentUser } from '@/store/hooks'

import { MOBILE_TAB_PATHS, NAV_ITEMS } from './navigation'

/**
 * Bottom tab bar on phones. Mirrors the most-used sidebar destinations so the primary
 * workflow is reachable with a thumb.
 */
export function MobileTabBar() {
  const user = useCurrentUser()

  const tabs = MOBILE_TAB_PATHS.map((path) =>
    NAV_ITEMS.find((item) => item.to === path),
  ).filter((item): item is NonNullable<typeof item> =>
    Boolean(item && can(user, item.resource, 'view')),
  )

  if (tabs.length === 0) return null

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-stretch border-t border-border bg-card md:hidden"
    >
      {tabs.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] transition-colors',
              isActive ? 'text-primary' : 'text-muted-foreground',
            )
          }
        >
          <item.icon className="size-4" aria-hidden="true" />
          <span className="max-w-full truncate px-1">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
