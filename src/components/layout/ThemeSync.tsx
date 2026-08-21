import { useEffect } from 'react'

import { useAppSelector } from '@/store/hooks'

/**
 * Applies the chosen theme to `<html>`.
 *
 * Rendered once inside the app shell. Kept as a component (rather than a slice side
 * effect) so it can also follow the OS setting live when the user picks "system".
 */
export function ThemeSync() {
  const theme = useAppSelector((state) => state.ui.theme)

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')

    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches)
      root.classList.toggle('dark', isDark)
      root.style.colorScheme = isDark ? 'dark' : 'light'
    }

    apply()
    if (theme !== 'system') return

    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  return null
}
