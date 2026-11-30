import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DButton } from '../../components/buttons/DButton'
import { EmptyState, ErrorState, Spinner } from '../../components/feedback/States'
import { Field } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { Tabs } from '../../components/ui/Tabs'
import { useCases } from '../../hooks/useData'
import { api, ApiError } from '../../services/api'
import { fmtDate } from '../../utils/format'

export default function CasesPage() {
  const { data, isLoading, error, refetch } = useCases()
  const qc = useQueryClient(), nav = useNavigate()
  const [q, setQ] = useState(''), [tab, setTab] = useState<'active' | 'archived' | 'all'>('active')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ title: '', body_location: '', description: '' })
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)

  const create = async () => {
    if (!f.title.trim()) return setErr('Give the case a name.')
    setBusy(true)
    try { const c = await api.cases.create({ title: f.title, body_location: f.body_location || undefined, description: f.description || undefined }); await qc.invalidateQueries({ queryKey: ['cases'] }); nav(`/cases/${c.id}`) }
    catch (e) { setErr(e instanceof ApiError ? e.message : 'Could not create case.'); setBusy(false) }
  }

  if (isLoading) return <Spinner />
  if (error) return <ErrorState message="Couldn’t load your cases." onRetry={() => refetch()} />
  const list = (data ?? []).filter((c) => (tab === 'all' || c.status === tab) && (c.title + (c.body_location ?? '')).toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Library</p><h1 className="mt-2 text-4xl">My cases</h1></div>
        <DButton onClick={() => { setOpen(true); setErr('') }}>New case</DButton>
      </div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <input className="input max-w-xs" placeholder="Search cases" aria-label="Search cases" value={q} onChange={(e) => setQ(e.target.value)} />
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'active', label: 'Active' }, { id: 'archived', label: 'Archived' }, { id: 'all', label: 'All' }]} />
      </div>
      {!list.length ? <EmptyState title={data?.length ? 'No matching cases' : 'No cases yet'} text="A case groups dated photographs of one skin concern." action={<DButton onClick={() => setOpen(true)}>Create a case</DButton>} /> : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <li key={c.id}>
              <Link to={`/cases/${c.id}`} className="group block overflow-hidden rounded-3xl border border-line bg-surface transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="aspect-[16/10] bg-surface2">{c.cover_observation_id && <img loading="lazy" alt="" src={`/api/v1/observations/${c.cover_observation_id}/image?size=thumb`} className="h-full w-full object-cover" />}</div>
                <div className="p-5">
                  <h2 className="font-display text-xl">{c.title}</h2>
                  <p className="text-sm text-muted">{c.body_location || 'No body site'}{c.status === 'archived' ? ' · archived' : ''}</p>
                  <p className="mt-3 text-sm">{c.observation_count} observation{c.observation_count === 1 ? '' : 's'} · last {fmtDate(c.last_observation_date)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New case">
        <div className="space-y-4">
          <Field label="Name" htmlFor="ct"><input id="ct" className="input" maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Body site (optional)" htmlFor="cb"><input id="cb" className="input" maxLength={120} value={f.body_location} onChange={(e) => setF({ ...f, body_location: e.target.value })} /></Field>
          <Field label="Notes (optional)" htmlFor="cd"><textarea id="cd" rows={3} className="input" maxLength={2000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          {err && <p className="err" role="alert">{err}</p>}
          <div className="flex justify-end gap-3"><DButton variant="ghost" onClick={() => setOpen(false)}>Cancel</DButton><DButton loading={busy} onClick={create}>Create</DButton></div>
        </div>
      </Modal>
    </div>
  )
}
