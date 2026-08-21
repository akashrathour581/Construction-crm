import { useEffect, useState } from 'react'

/**
 * Debounces a rapidly-changing value. Used for search inputs so a query only fires once
 * the user stops typing rather than on every keystroke.
 */
export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
