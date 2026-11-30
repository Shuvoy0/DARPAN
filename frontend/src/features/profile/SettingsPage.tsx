import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DButton } from '../../components/buttons/DButton'
import { ThemeToggle } from '../../components/buttons/ThemeToggle'
import { Disclaimer } from '../../components/feedback/States'
import { Field } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { Tabs } from '../../components/ui/Tabs'
import { useMe } from '../../hooks/useData'
import { api, ApiError } from '../../services/api'
import { fmtDate } from '../../utils/format'

const m = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong.')

export default function SettingsPage() {
  const { data: me } = useMe()
  const qc = useQueryClient(), nav = useNavigate()
  const [tab, setTab] = useState<'profile' | 'password' | 'prefs' | 'privacy'>('profile')
  const [name, setName] = useState(me?.full_name ?? ''), [msg, setMsg] = useState(''), [err, setErr] = useState('')
  const [cur, setCur] = useState(''), [nw, setNw] = useState('')
  const [del, setDel] = useState(false), [delPw, setDelPw] = useState(''), [delTxt, setDelTxt] = useState('')
  if (!me) return null
  const run = async (fn: () => Promise<unknown>, ok: string) => { setErr(''); setMsg(''); try { await fn(); setMsg(ok) } catch (e) { setErr(m(e)) } }

  return (
    <div className="max-w-2xl">
      <p className="eyebrow">Account</p><h1 className="mb-6 mt-2 text-4xl">Profile & settings</h1>
      <Tabs value={tab} onChange={(t) => { setTab(t); setMsg(''); setErr('') }} tabs={[{ id: 'profile', label: 'Profile' }, { id: 'password', label: 'Password' }, { id: 'prefs', label: 'Preferences' }, { id: 'privacy', label: 'Privacy & data' }]} />
      <div className="mt-8 space-y-5" aria-live="polite">
        {tab === 'profile' && (<>
          <Field label="Full name" htmlFor="n"><input id="n" className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Email" htmlFor="e" hint={me.email_verified ? 'Verified' : 'Not verified yet'}><input id="e" className="input" value={me.email} readOnly /></Field>
          <DButton disabled={name.trim().length < 2} onClick={() => run(async () => { await api.auth.updateProfile(name.trim()); await qc.invalidateQueries({ queryKey: ['me'] }) }, 'Profile saved.')}>Save</DButton>
        </>)}
        {tab === 'password' && (<>
          <Field label="Current password" htmlFor="c"><input id="c" type="password" className="input" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <Field label="New password" htmlFor="nn" hint="At least 10 characters, with a letter and a number."><input id="nn" type="password" className="input" autoComplete="new-password" value={nw} onChange={(e) => setNw(e.target.value)} /></Field>
          <DButton disabled={!cur || nw.length < 10} onClick={() => run(async () => { await api.auth.changePassword(cur, nw); setCur(''); setNw('') }, 'Password updated.')}>Update password</DButton>
        </>)}
        {tab === 'prefs' && (
          <div className="flex items-center justify-between rounded-2xl border border-line p-5"><div><p className="font-medium">Theme</p><p className="text-sm text-muted">Day or night. Your choice is remembered on this device.</p></div><ThemeToggle /></div>
        )}
        {tab === 'privacy' && (<>
          <div className="panel"><h2 className="text-2xl">Consent</h2>
            <p className="mt-2 text-sm text-muted">Accepted {fmtDate(me.consent_accepted_at)} (version {me.consent_version}). Photographs are stored privately and sent to an external assessment service only when you start an analysis.</p></div>
          <div className="panel"><h2 className="text-2xl">Export your data</h2><p className="mb-4 mt-2 text-sm text-muted">Download your account, cases, observations and analyses as JSON (image files are not included).</p><a className="dbtn dbtn-ghost dbtn-sm" href={api.auth.exportUrl}>Download export</a></div>
          <div className="panel border-[#b3362c]/40"><h2 className="text-2xl">Delete account</h2><p className="mb-4 mt-2 text-sm text-muted">Permanently removes your account, every case, photograph and analysis.</p><DButton variant="danger" small onClick={() => setDel(true)}>Delete my account</DButton></div>
        </>)}
        {msg && <p className="text-sm text-brand dark:text-highlight">{msg}</p>}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
      <Disclaimer className="mt-10" />
      <Modal open={del} onClose={() => setDel(false)} title="Delete your account?">
        <p className="mb-4 text-sm text-muted">This cannot be undone. Type DELETE and enter your password to confirm.</p>
        <div className="space-y-3"><input aria-label="Type DELETE" className="input" value={delTxt} onChange={(e) => setDelTxt(e.target.value)} placeholder="DELETE" /><input aria-label="Password" type="password" className="input" value={delPw} onChange={(e) => setDelPw(e.target.value)} placeholder="Password" /></div>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="mt-5 flex justify-end gap-3"><DButton variant="ghost" onClick={() => setDel(false)}>Cancel</DButton><DButton variant="danger" disabled={delTxt !== 'DELETE' || !delPw} onClick={async () => { try { await api.auth.deleteAccount(delPw); qc.clear(); nav('/') } catch (e) { setErr(m(e)) } }}>Confirm delete</DButton></div>
      </Modal>
    </div>
  )
}
