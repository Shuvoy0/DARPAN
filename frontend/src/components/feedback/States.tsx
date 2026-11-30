import { AlertTriangle, Loader2 } from 'lucide-react'
import { ReactNode } from 'react'

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-3 py-16 text-muted"><Loader2 className="h-5 w-5 animate-spin" aria-hidden />{label}…</div>
)

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md py-14 text-center">
      <svg viewBox="0 0 80 80" className="mx-auto mb-5 h-16 w-16 text-accent" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <circle cx="40" cy="40" r="30" opacity=".35" /><circle cx="40" cy="40" r="18" /><circle cx="40" cy="40" r="5" fill="currentColor" />
      </svg>
      <h2 className="text-2xl">{title}</h2>
      <p className="mb-6 mt-2 text-muted">{text}</p>
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-14 text-center">
      <AlertTriangle className="h-8 w-8 text-[#b3362c]" aria-hidden />
      <p>{message}</p>
      {onRetry && <button className="dbtn dbtn-ghost dbtn-sm" onClick={onRetry}>Try again</button>}
    </div>
  )
}

export const Disclaimer = ({ className = '' }: { className?: string }) => (
  <p className={`text-xs leading-relaxed text-muted ${className}`}>
    DARPAN is an academic monitoring prototype. It is not a medical device, does not diagnose disease, and does not replace a qualified dermatologist.
  </p>
)
