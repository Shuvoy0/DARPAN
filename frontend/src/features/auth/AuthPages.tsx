import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ReactNode, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { DButton } from '../../components/buttons/DButton'
import { ThemeToggle } from '../../components/buttons/ThemeToggle'
import { Disclaimer } from '../../components/feedback/States'
import { Wordmark } from '../../components/navigation/Wordmark'
import { Field } from '../../components/ui/Field'
import { api, ApiError } from '../../services/api'

function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-deep p-12 lg:flex">
        <Wordmark light />
        <div>
          <p className="font-display text-5xl leading-tight text-white">A quiet record of how your skin changes.</p>
          <p className="mt-4 max-w-sm text-white/70">Dated photographs, cautious AI observations, and a private history only you can see.</p>
        </div>
        <svg className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 text-highlight/30" viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden>
          {[90, 70, 50, 30].map((r) => <circle key={r} cx="100" cy="100" r={r} />)}
        </svg>
        <Disclaimer className="!text-white/50" />
      </div>
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end"><span className="lg:hidden"><Wordmark /></span><ThemeToggle /></div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          <h1 className="text-4xl">{title}</h1>
          <p className="mb-8 mt-2 text-muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

const msg = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong.')
const pw = z.string().min(10, 'At least 10 characters').regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number')

export function SignupPage() {
  const nav = useNavigate(), qc = useQueryClient()
  const [error, setError] = useState('')
  const schema = z.object({ full_name: z.string().min(2, 'Enter your name'), email: z.string().email('Enter a valid email'), password: pw, confirm: z.string(), consent: z.literal(true, { errorMap: () => ({ message: 'Consent is required to create an account' }) }) }).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' })
  type F = z.infer<typeof schema>
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema) })
  const onSubmit = async (d: F) => {
    setError('')
    try { await api.auth.register({ full_name: d.full_name, email: d.email, password: d.password, consent: true }); await qc.invalidateQueries({ queryKey: ['me'] }); nav('/dashboard') } catch (e) { setError(msg(e)) }
  }
  return (
    <AuthFrame title="Create your account" subtitle="Start a private, dated record of a skin concern.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Full name" htmlFor="full_name" error={errors.full_name?.message}><input id="full_name" className="input" autoComplete="name" {...register('full_name')} /></Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}><input id="email" type="email" className="input" autoComplete="email" {...register('email')} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 10 characters, with a letter and a number."><input id="password" type="password" className="input" autoComplete="new-password" {...register('password')} /></Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}><input id="confirm" type="password" className="input" autoComplete="new-password" {...register('confirm')} /></Field>
        <div>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 accent-brand" {...register('consent')} />
            <span>I agree to the terms and privacy statement. I understand my photographs are stored privately and, only when I start an analysis, sent to an external assessment service to generate a preliminary, non-diagnostic description. I can delete my data at any time.</span></label>
          {errors.consent && <p className="err" role="alert">{errors.consent.message}</p>}
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <DButton type="submit" loading={isSubmitting} className="w-full">Sign up</DButton>
        <p className="text-center text-sm text-muted">Already have an account? <Link className="font-medium text-accent underline" to="/login">Sign in</Link></p>
      </form>
    </AuthFrame>
  )
}

export function LoginPage() {
  const nav = useNavigate(), qc = useQueryClient()
  const [error, setError] = useState('')
  const schema = z.object({ email: z.string().email('Enter a valid email'), password: z.string().min(1, 'Enter your password'), remember: z.boolean() })
  type F = z.infer<typeof schema>
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(schema), defaultValues: { remember: false } })
  const onSubmit = async (d: F) => {
    setError('')
    try { await api.auth.login(d); await qc.invalidateQueries({ queryKey: ['me'] }); nav('/dashboard') } catch (e) { setError(msg(e)) }
  }
  return (
    <AuthFrame title="Welcome back" subtitle="Sign in to your private skin-monitoring record.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}><input id="email" type="email" className="input" autoComplete="email" {...register('email')} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}><input id="password" type="password" className="input" autoComplete="current-password" {...register('password')} /></Field>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-brand" {...register('remember')} />Remember this session</label>
          <Link to="/forgot-password" className="text-accent underline">Forgot password?</Link>
        </div>
        {error && <p className="err" role="alert">{error}</p>}
        <DButton type="submit" loading={isSubmitting} className="w-full">Sign in</DButton>
        <p className="text-center text-sm text-muted">New to DARPAN? <Link className="font-medium text-accent underline" to="/signup">Create an account</Link></p>
      </form>
    </AuthFrame>
  )
}

export function ForgotPage() {
  const [done, setDone] = useState(false), [error, setError] = useState('')
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().email('Enter a valid email') })) })
  return (
    <AuthFrame title="Reset your password" subtitle="We’ll email you a link if the account exists.">
      {done ? <p className="panel">If an account exists for that address, a reset link has been sent. In development, check the backend console.</p> : (
        <form onSubmit={handleSubmit(async (d) => { try { await api.auth.forgot(d.email); setDone(true) } catch (e) { setError(msg(e)) } })} className="space-y-4" noValidate>
          <Field label="Email" htmlFor="email" error={errors.email?.message}><input id="email" type="email" className="input" {...register('email')} /></Field>
          {error && <p className="err" role="alert">{error}</p>}
          <DButton type="submit" loading={isSubmitting} className="w-full">Send reset link</DButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-accent underline">Back to sign in</Link></p>
    </AuthFrame>
  )
}

export function ResetPage() {
  const [params] = useSearchParams(), nav = useNavigate()
  const [error, setError] = useState('')
  const schema = z.object({ password: pw, confirm: z.string() }).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })
  return (
    <AuthFrame title="Choose a new password" subtitle="You’ll be signed out everywhere else.">
      <form onSubmit={handleSubmit(async (d) => { try { await api.auth.reset(params.get('token') ?? '', d.password); nav('/login') } catch (e) { setError(msg(e)) } })} className="space-y-4" noValidate>
        <Field label="New password" htmlFor="password" error={errors.password?.message}><input id="password" type="password" className="input" autoComplete="new-password" {...register('password')} /></Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}><input id="confirm" type="password" className="input" autoComplete="new-password" {...register('confirm')} /></Field>
        {error && <p className="err" role="alert">{error}</p>}
        <DButton type="submit" loading={isSubmitting} className="w-full">Update password</DButton>
      </form>
    </AuthFrame>
  )
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const [state, setState] = useState<'working' | 'ok' | 'bad'>('working')
  useEffect(() => { api.auth.verifyEmail(params.get('token') ?? '').then(() => setState('ok')).catch(() => setState('bad')) }, [params])
  return (
    <AuthFrame title={state === 'ok' ? 'Email verified' : state === 'bad' ? 'Link not valid' : 'Verifying…'} subtitle={state === 'ok' ? 'Thank you — your email address is confirmed.' : state === 'bad' ? 'This link is invalid or has expired. Sign in and request a new one.' : 'One moment.'}>
      <Link to="/dashboard" className="dbtn">Continue</Link>
    </AuthFrame>
  )
}
