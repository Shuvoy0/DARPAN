import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, Download, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DButton, DLink } from '../../components/buttons/DButton'
import { EmptyState, ErrorState, Spinner } from '../../components/feedback/States'
import { Field } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { api } from '../../services/api'
import { fmtDate } from '../../utils/format'

const badge: Record<string, string> = { completed: 'Analysed', failed: 'Failed', processing: 'Analysing', queued: 'Queued' }

export default function CaseDetailPage() {
  const { caseId = '' } = useParams()
  const nav = useNavigate(), qc = useQueryClient()
  const c = useQuery({ queryKey: ['case', caseId], queryFn: () => api.cases.get(caseId) })
  const o = useQuery({ queryKey: ['case-obs', caseId], queryFn: () => api.observations.forCase(caseId) })
  const [rename, setRename] = useState<string | null>(null), [del, setDel] = useState(false)
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['case', caseId] }), qc.invalidateQueries({ queryKey: ['cases'] }), qc.invalidateQueries({ queryKey: ['case-obs', caseId] }), qc.invalidateQueries({ queryKey: ['observations'] })])

  if (c.isLoading || o.isLoading) return <Spinner />
  if (c.error || !c.data) return <ErrorState message="This case could not be found." />
  const cs = c.data, obs = o.data ?? []

  return (
    <div>
      <p className="eyebrow">Case{cs.status === 'archived' ? ' · archived' : ''}</p>
      <div className="mb-2 mt-2 flex flex-wrap items-center gap-3"><h1 className="text-4xl">{cs.title}</h1><button aria-label="Rename case" className="rounded-lg p-2 text-muted hover:text-ink" onClick={() => setRename(cs.title)}><Pencil className="h-4 w-4" /></button></div>
      <p className="text-muted">{cs.body_location || 'No body site'} · created {fmtDate(cs.created_at)}</p>
      {cs.description && <p className="mt-3 max-w-2xl">{cs.description}</p>}
      <div className="my-8 flex flex-wrap gap-3">
        <DLink to={`/analysis/new?case=${cs.id}`}>Add observation</DLink>
        <DLink variant="ghost" to={`/progression/${cs.id}`}>Compare images</DLink>
        <DButton variant="ghost" onClick={async () => { const r = await api.cases.createReport(cs.id); window.location.href = r.download_url }}><Download className="h-4 w-4" aria-hidden />Export report</DButton>
        <DButton variant="ghost" onClick={async () => { await api.cases.update(cs.id, { status: cs.status === 'active' ? 'archived' : 'active' }); await refresh() }}><Archive className="h-4 w-4" aria-hidden />{cs.status === 'active' ? 'Archive' : 'Restore'}</DButton>
        <DButton variant="danger" onClick={() => setDel(true)}><Trash2 className="h-4 w-4" aria-hidden />Delete</DButton>
      </div>

      <h2 className="mb-4 text-2xl">Timeline</h2>
      {!obs.length ? <EmptyState title="No observations yet" text="Add the first dated photograph to start this timeline." action={<DLink to={`/analysis/new?case=${cs.id}`}>Add observation</DLink>} /> : (
        <ol className="relative space-y-6 border-l border-line pl-8">
          {obs.map((x) => (
            <li key={x.id} className="relative">
              <span className="absolute -left-[2.45rem] top-3 h-3 w-3 rounded-full bg-accent ring-4 ring-bg" aria-hidden />
              <div className="flex flex-wrap gap-5 rounded-3xl border border-line bg-surface p-4">
                <img src={x.thumb_url} loading="lazy" alt={`Photograph from ${fmtDate(x.observation_date)}`} className="h-28 w-28 rounded-2xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-xl">{fmtDate(x.observation_date)}</p>
                  <p className="text-sm text-muted">{x.body_location || '—'}</p>
                  {x.symptoms && <p className="mt-1 text-sm">“{x.symptoms}”</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                    <span className="rounded-full bg-surface2 px-3 py-1">{x.analysis_status ? badge[x.analysis_status] : 'Not analysed'}</span>
                    {x.analysis_id ? <Link className="text-accent underline" to={`/analysis/${x.analysis_id}`}>View analysis</Link> : <button className="text-accent underline" onClick={async () => { const a = await api.analysis.start(x.id); nav(`/analysis/${a.id}`) }}>Analyse</button>}
                    <button className="text-muted underline" onClick={async () => { if (confirm('Delete this observation and its image?')) { await api.observations.remove(x.id); await refresh() } }}>Delete</button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <Modal open={rename !== null} onClose={() => setRename(null)} title="Rename case">
        <Field label="Name" htmlFor="rn"><input id="rn" className="input" maxLength={120} value={rename ?? ''} onChange={(e) => setRename(e.target.value)} /></Field>
        <div className="mt-4 flex justify-end gap-3"><DButton variant="ghost" onClick={() => setRename(null)}>Cancel</DButton><DButton disabled={!rename?.trim()} onClick={async () => { await api.cases.update(cs.id, { title: rename! }); setRename(null); await refresh() }}>Save</DButton></div>
      </Modal>
      <Modal open={del} onClose={() => setDel(false)} title="Delete this case?">
        <p className="text-muted">This permanently deletes the case, all {cs.observation_count} photographs and their analyses. It cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-3"><DButton variant="ghost" onClick={() => setDel(false)}>Cancel</DButton><DButton variant="danger" onClick={async () => { await api.cases.remove(cs.id); await qc.invalidateQueries({ queryKey: ['cases'] }); await qc.invalidateQueries({ queryKey: ['observations'] }); nav('/cases') }}>Confirm delete</DButton></div>
      </Modal>
    </div>
  )
}
