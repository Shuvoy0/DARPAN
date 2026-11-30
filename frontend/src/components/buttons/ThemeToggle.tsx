import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../store/theme'

/** Tactile pill switch with a sliding illuminated thumb (day / night). */
export function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      role="switch"
      aria-checked={dark}
      aria-label={dark ? 'Switch to day mode' : 'Switch to night mode'}
      onClick={toggle}
      className="relative h-9 w-[4.5rem] shrink-0 rounded-full border border-line p-0.5 shadow-inner transition-colors duration-300"
      style={{ background: dark ? 'linear-gradient(180deg,#0a1b22,#102A35)' : 'linear-gradient(180deg,#d7eeec,#eef8f7)' }}
    >
      <Sun className={`absolute left-2.5 top-2.5 h-4 w-4 transition-opacity ${dark ? 'opacity-40 text-muted' : 'opacity-0'}`} aria-hidden />
      <Moon className={`absolute right-2.5 top-2.5 h-4 w-4 transition-opacity ${dark ? 'opacity-0' : 'opacity-40 text-muted'}`} aria-hidden />
      <span
        className="relative flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-300 ease-out"
        style={{
          transform: dark ? 'translateX(2.25rem)' : 'translateX(0)',
          background: dark ? 'radial-gradient(circle at 35% 30%,#7be3ef,#d76e76 60%,#0a8a99)' : 'radial-gradient(circle at 35% 30%,#fff,#e6f6f4 60%,#bfe3de)',
          boxShadow: dark ? '0 0 14px 2px rgb(176 26 0 / .55), inset 0 1px 0 rgb(255 255 255 / .5)' : '0 2px 6px rgb(0 77 64 / .3), inset 0 1px 0 #fff',
        }}
      >
        {dark ? <Moon className="h-4 w-4 text-navy" aria-hidden /> : <Sun className="h-4 w-4 text-brand" aria-hidden />}
      </span>
    </button>
  )
}
