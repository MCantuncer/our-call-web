// The colour theme: dark by default (the room is dark), light on request. Kept in this browser only.
export type Theme = 'dark' | 'light'

const KEY = 'theme'

/** The saved theme, or dark. Storage can be blocked (private windows): then it is dark. */
export function savedTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

/** Puts the theme on the page and remembers it. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f4f1ea' : '#141210')
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // not remembered; the page still switches
  }
}
