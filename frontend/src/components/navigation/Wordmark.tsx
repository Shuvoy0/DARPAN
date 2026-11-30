import { Link } from 'react-router-dom'

export function Wordmark({ to = '/', light = false }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5" aria-label="DARPAN home">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <circle cx="16" cy="16" r="14" fill="rgb(var(--brand-deep))" /><circle cx="16" cy="16" r="9" fill="none" stroke="rgb(var(--highlight))" strokeWidth="1.5" /><circle cx="16" cy="16" r="3.5" fill="rgb(var(--highlight))" />
      </svg>
      <span className={`font-display text-2xl font-semibold tracking-[0.12em] ${light ? 'text-white' : 'text-brand-deep dark:text-ink'}`}>DARPAN</span>
    </Link>
  )
}
