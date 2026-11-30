import { create } from 'zustand'

type Theme = 'light' | 'dark'
const initial = (): Theme => {
  try {
    const t = localStorage.getItem('darpan-theme') as Theme | null
    if (t === 'light' || t === 'dark') return t
  } catch { /* ignore */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

interface ThemeState { theme: Theme; toggle: () => void }
export const useTheme = create<ThemeState>((set, get) => ({
  theme: initial(),
  toggle: () => {
    const next: Theme = get().theme === 'dark' ? 'light' : 'dark'
    document.documentElement.classList.toggle('dark', next === 'dark')
    try { localStorage.setItem('darpan-theme', next) } catch { /* ignore */ }
    set({ theme: next })
  },
}))
