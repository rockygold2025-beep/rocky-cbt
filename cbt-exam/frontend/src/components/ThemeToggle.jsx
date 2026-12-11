import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const STORAGE_KEY = 'rockyexam_theme'

function readTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {}
  return 'dark'
}

export default function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try { localStorage.setItem(STORAGE_KEY, theme) } catch {}
  }, [theme])

  const isDark = theme === 'dark'
  return (
    <div className="theme-switch-float" aria-label="Appearance settings">
      <span className="theme-switch-label">{isDark ? 'Dark mode' : 'Light mode'}</span>
      <button
        type="button"
        className={`theme-switch ${isDark ? 'is-dark' : 'is-light'}`}
        role="switch"
        aria-checked={!isDark}
        aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
      >
        <span className="theme-switch-thumb">
          {isDark ? <Moon size={14} /> : <Sun size={14} />}
        </span>
      </button>
    </div>
  )
}
