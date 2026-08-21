import { ChevronRight } from 'lucide-react'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { NAV_ITEMS } from './navigation'

interface BreadcrumbContextValue {
  detailLabel: string | null
  setDetailLabel: (label: string | null) => void
}

const BreadcrumbContext = createContext<BreadcrumbContextValue | null>(null)

export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [detailLabel, setDetailLabel] = useState<string | null>(null)
  const value = useMemo(() => ({ detailLabel, setDetailLabel }), [detailLabel])
  return <BreadcrumbContext.Provider value={value}>{children}</BreadcrumbContext.Provider>
}

/**
 * Lets a detail page name itself in the breadcrumb trail.
 *
 * The router alone only knows the record id; the human-readable name arrives with the
 * query, so the page pushes it up once loaded and clears it on unmount.
 */
export function useBreadcrumbLabel(label: string | null | undefined): void {
  const context = useContext(BreadcrumbContext)

  useEffect(() => {
    if (!context) return
    context.setDetailLabel(label ?? null)
    return () => context.setDetailLabel(null)
    // `setDetailLabel` is a stable setState function, so `label` is the real dependency.
  }, [label, context])
}

const SETTINGS_LABEL = 'Settings'

export function Breadcrumbs() {
  const location = useLocation()
  const context = useContext(BreadcrumbContext)

  const segments = location.pathname.split('/').filter(Boolean)
  if (segments.length === 0) return null

  const sectionPath = `/${segments[0]}`
  const navItem = NAV_ITEMS.find((item) => item.to === sectionPath)
  const sectionLabel =
    navItem?.label ?? (sectionPath === '/settings' ? SETTINGS_LABEL : humanise(segments[0]))

  const isDetail = segments.length > 1
  const detailLabel = context?.detailLabel

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <li className="shrink-0">
          {isDetail ? (
            <Link to={sectionPath} className="transition-colors hover:text-foreground">
              {sectionLabel}
            </Link>
          ) : (
            <span className="font-medium text-foreground">{sectionLabel}</span>
          )}
        </li>
        {isDetail && (
          <>
            <ChevronRight className="size-3 shrink-0" aria-hidden="true" />
            <li className="min-w-0">
              <span className="block truncate font-medium text-foreground">
                {detailLabel ?? 'Loading…'}
              </span>
            </li>
          </>
        )}
      </ol>
    </nav>
  )
}

function humanise(segment: string): string {
  return segment.replace(/-/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}
