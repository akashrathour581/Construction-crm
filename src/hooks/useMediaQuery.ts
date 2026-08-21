import { useEffect, useState } from 'react'

/** Subscribes to a CSS media query. Returns `false` during SSR-less first paint. */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia(query)
    const listener = (event: MediaQueryListEvent) => setMatches(event.matches)

    setMatches(mediaQuery.matches)
    mediaQuery.addEventListener('change', listener)
    return () => mediaQuery.removeEventListener('change', listener)
  }, [query])

  return matches
}

/** Tailwind's `md` breakpoint — the point where the sidebar becomes permanent. */
export const useIsDesktop = () => useMediaQuery('(min-width: 768px)')

/** Tailwind's `lg` breakpoint — the point where the sidebar can stay expanded. */
export const useIsWideScreen = () => useMediaQuery('(min-width: 1024px)')
