import { Loader2 } from 'lucide-react'
import { ButtonHTMLAttributes, forwardRef } from 'react'
import { Link, LinkProps } from 'react-router-dom'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
const cls = (v: Variant, sm?: boolean, extra?: string) =>
  ['dbtn', v === 'secondary' && 'dbtn-secondary', v === 'ghost' && 'dbtn-ghost', v === 'danger' && 'dbtn-danger', sm && 'dbtn-sm', extra].filter(Boolean).join(' ')

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; small?: boolean; loading?: boolean }

/** The one action-button language used for Sign up, Sign in, Upload, Analyse, Save, Delete, Confirm… */
export const DButton = forwardRef<HTMLButtonElement, BtnProps>(({ variant = 'primary', small, loading, className, children, disabled, type = 'button', ...rest }, ref) => (
  <button ref={ref} type={type} className={cls(variant, small, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
    {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
    {children}
  </button>
))
DButton.displayName = 'DButton'

export function DLink({ variant = 'primary', small, className, ...rest }: LinkProps & { variant?: Variant; small?: boolean }) {
  return <Link className={cls(variant, small, className)} {...rest} />
}
