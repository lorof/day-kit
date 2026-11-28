import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

function preferredTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Light/dark theme applied as a class on the document element. */
export function useTheme(): readonly [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(preferredTheme)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])
  return [
    theme,
    () => {
      setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
    },
  ] as const
}
