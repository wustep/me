import * as React from 'react'

import { useDarkMode } from '@/lib/use-dark-mode'

/**
 * The site's dark mode, safe to read while rendering: the server doesn't know
 * the visitor's theme, so `isDark` stays false until the page has mounted.
 * CSS should key off `:global(body.dark-mode)` instead, which is right from
 * the first paint.
 */
export function useAltTheme() {
  const { isDarkMode, toggleDarkMode } = useDarkMode()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])
  return { isDark: mounted && isDarkMode, toggleDarkMode, mounted }
}
