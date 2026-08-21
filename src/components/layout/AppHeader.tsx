import { Menu, Search } from 'lucide-react'
import { useEffect } from 'react'

import { Button } from '@/components/ui/button'
import { useAppDispatch } from '@/store/hooks'
import { setGlobalSearchOpen, setMobileNavOpen } from '@/store/slices/uiSlice'

import { Breadcrumbs } from './Breadcrumbs'
import { NotificationsMenu } from './NotificationsMenu'
import { UserMenu } from './UserMenu'

/** Sticky top bar: navigation trigger, breadcrumbs, search, notifications, account. */
export function AppHeader() {
  const dispatch = useAppDispatch()

  // ⌘K / Ctrl+K opens global search from anywhere in the app.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        dispatch(setGlobalSearchOpen(true))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dispatch])

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur md:px-4">
      <Button
        variant="ghost"
        size="icon-sm"
        className="md:hidden"
        onClick={() => dispatch(setMobileNavOpen(true))}
        aria-label="Open navigation menu"
      >
        <Menu />
      </Button>

      <div className="hidden min-w-0 flex-1 md:block">
        <Breadcrumbs />
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={() => dispatch(setGlobalSearchOpen(true))}
        className="ml-auto justify-start gap-2 text-muted-foreground md:ml-0 md:w-64"
        aria-label="Search records"
      >
        <Search />
        <span className="hidden md:inline">Search…</span>
        <kbd className="ml-auto hidden rounded border border-border px-1 text-[10px] md:inline">
          ⌘K
        </kbd>
      </Button>

      <NotificationsMenu />
      <UserMenu />
    </header>
  )
}
