import { useQuery, useQueryClient } from '@tanstack/react-query'
import { gsap } from 'gsap'
import { AlertTriangle, Check, Download, Loader2 } from 'lucide-react'
import { ReactNode, useEffect, useRef, useState } from 'react'
import { Bar, BarChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DButton, DLink } from '../../components/buttons/DButton'
import { Disclaimer, ErrorState, Spinner } from '../../components/feedback/States'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { api } from '../../services/api'
import { questions } from './Questionnaire'
import { fmtDate } from '../../utils/format'

const Section = ({ letter, title, children }: { letter: string; title: string; children: ReactNode }) => (
  <section className="border-t border-line pt-6">
    <h2 className="mb-3 flex items-baseline gap-3 text-2xl"><span className="font-sans text-xs font-semibold tracking-widest text-accent">{letter}</span>{title}</h2>
    {children}
  </section>
)
const List = ({ items, empty = 'Not available' }: { items: string[]; empty?: string }) =>
  items.length ? <ul className="list-disc space-y-1.5 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-muted">{empty}</p>

export default function AnalysisResultPage() {
  const { analysisId = '' } = useParams()
  const nav = useNavigate(), qc = useQueryClient()
  const reduced = useReducedMotion()
  const { data: a, error, refetch } = useQuery({
    queryKey: ['analysis', analysisId],
    queryFn: () => api.analysis.get(analysisId),
    refetchInterval: (q) => (q.state.data && (q.state.data.status === 'queued' || q.state.data.status === 'processing') ? 1500 : false),
  })
  const { data: obs } = useQuery({ queryKey: ['observation', a?.observation_id], queryFn: () => api.observations.get(a!.observation_id), enabled: !!a })
  const history = useQuery({ queryKey: ['progression', a?.case_id], queryFn: () => api.progression.get(a!.case_id!), enabled: !!a?.case_id && a.status === 'completed' })
  const [mode, setMode] = useState<'original' | 'region'>('original')
  const [busy, setBusy] = useState(false)
  const inner = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null)
  const region = a?.result?.affected_region ?? null

  // Zoom toward the region ONLY when the provider returned a valid region.
  useEffect(() => {
    if (!inner.current || !wrap.current) return
    const W = wrap.current.clientWidth, H = wrap.current.clientHeight
    if (mode === 'region' && region) {
      const s = Math.min(0.8 / region.width, 0.8 / region.height, 4)
      gsap.to(inner.current, { scale: s, x: W / 2 - (region.x + region.width / 2) * W * s, y: H / 2 - (region.y + region.height / 2) * H * s, transformOrigin: '0 0', duration: reduced ? 0 : 1.2, ease: 'power2.inOut' })
    } else gsap.to(inner.current, { scale: 1, x: 0, y: 0, transformOrigin: '0 0', duration: reduced ? 0 : 0.8, ease: 'power2.inOut' })
  }, [mode, region, reduced])

  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
  if (!a) return <Spinner label="Loading analysis" />

  const working = a.status === 'queued' || a.status === 'processing'
  const r = a.result
  const ar = obs?.width && obs?.height ? obs.width / obs.height : 4 / 3
  const counts = r && !r.inconclusive ? [
    { name: 'Visible features', count: r.visible_features.length },
    { name: 'Tentative categories', count: r.possible_conditions.length },
  ] : []
  const observations = history.data?.observations ?? []
  const previous = observations.filter((o) => o.id !== obs?.id && obs &&
    (o.observation_date < obs.observation_date || (o.observation_date === obs.observation_date && o.created_at < obs.created_at)))
  const lighting = observations.filter((o) => o.brightness != null)
  const prior = previous[previous.length - 1]
  const stages = [
    { label: 'Image received', state: 'done' },
    { label: 'Quality check', state: obs ? (obs.quality_status === 'warning' ? 'warn' : 'done') : 'wait' },
    { label: 'DARPAN assessment', state: working ? 'active' : a.status === 'failed' ? 'fail' : 'done' },
    { label: 'Result', state: a.status === 'completed' ? 'done' : 'wait' },
  ]

  const retry = async () => { setBusy(true); try { const n = await api.analysis.start(a.observation_id); await qc.invalidateQueries({ queryKey: ['observations'] }); nav(`/analysis/${n.id}`); } finally { setBusy(false) } }
  const report = async () => { if (!a.case_id) return; const rep = await api.cases.createReport(a.case_id); window.location.href = rep.download_url }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr]">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="eyebrow">Analysis</p>
        <h1 className="mb-5 mt-2 text-4xl">{a.case_title ?? 'Observation'}</h1>
        <div className="overflow-hidden rounded-3xl bg-navy p-2">
          <div ref={wrap} className="relative mx-auto overflow-hidden rounded-2xl" style={{ aspectRatio: ar, width: `min(100%, calc(62vh * ${ar}))` }}>
            <div ref={inner} className="absolute inset-0 will-change-transform">
              <img src={`/api/v1/observations/${a.observation_id}/image`} alt="Your uploaded photograph" className="h-full w-full object-fill" />
              {mode === 'region' && region && <div className="absolute rounded-md border-2 border-highlight shadow-[0_0_0_9999px_rgb(42_26_29/.35)]" style={{ left: `${region.x * 100}%`, top: `${region.y * 100}%`, width: `${region.width * 100}%`, height: `${region.height * 100}%` }} />}
            </div>
            {working && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute inset-0 bg-highlight/10" />
                <div className="absolute left-0 right-0 h-0.5 animate-scan bg-highlight shadow-[0_0_18px_4px_rgb(215_110_118/.7)]" />
              </div>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          {region ? (
            <div role="group" aria-label="Image view" className="flex rounded-xl bg-surface2 p-1 text-sm">
              {([['original', 'Original'], ['region', 'Region focus']] as const).map(([v, l]) => <button key={v} aria-pressed={mode === v} onClick={() => setMode(v)} className={`rounded-lg px-3 py-1.5 ${mode === v ? 'bg-surface font-medium shadow' : 'text-muted'}`}>{l}</button>)}
            </div>
          ) : <p className="text-xs text-muted">{a.status === 'completed' ? 'No reliable region was identified, so none is drawn. Your original photograph is shown unaltered.' : 'Your original photograph — never modified.'}</p>}
          {region && <p className="text-xs text-muted">AI-suggested region — approximate and unverified.</p>}
        </div>
        <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Progress">
          {stages.map((s) => (
            <li key={s.label} className="flex items-center gap-2 text-sm">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-white ${s.state === 'done' ? 'bg-brand' : s.state === 'active' ? 'bg-highlight' : s.state === 'fail' ? 'bg-[#b3362c]' : s.state === 'warn' ? 'bg-[#c98a00]' : 'bg-line'}`}>
                {s.state === 'done' ? <Check className="h-3.5 w-3.5" /> : s.state === 'active' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : s.state === 'fail' || s.state === 'warn' ? <AlertTriangle className="h-3.5 w-3.5" /> : null}
              </span>
              <span className={s.state === 'wait' ? 'text-muted' : ''}>{s.label}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="space-y-8">
        {working && <div className="panel flex items-center gap-4" role="status"><Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden /><div><p className="font-medium">Analysing your photograph…</p><p className="text-sm text-muted">This usually takes a few seconds. The scan line shows that processing is genuinely in progress.</p></div></div>}

        {a.status === 'failed' && (
          <div className="panel border-[#b3362c]/40" role="alert">
            <h2 className="text-2xl">The analysis couldn’t be completed</h2>
            <p className="mt-2">{a.error_message}</p>
            <div className="mt-4 flex gap-3"><DButton loading={busy} onClick={retry}>Try again</DButton>{a.case_id && <DLink variant="ghost" to={`/cases/${a.case_id}`}>Go to case</DLink>}</div>
          </div>
        )}

        {r && (
          <>
            <div className="rounded-2xl bg-surface2 p-4 text-sm">{r.disclaimer}</div>
            {r.inconclusive && <div className="rounded-2xl border border-[#c98a00]/50 p-4 text-sm" role="status">The assessment was inconclusive. A clearer, better-lit photograph may help.</div>}

            <Section letter="A" title="Assessment summary">
              <p>{r.image_description}</p>
              {counts.some(({ count }) => count > 0) && <figure className="my-4">
                <div className="h-36 min-w-0">
                  <ResponsiveContainer><BarChart data={counts}>
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} />
                    <YAxis allowDecimals={false} width={26} tick={{ fill: 'rgb(var(--muted))' }} />
                    <Tooltip contentStyle={{ background: 'rgb(var(--surface))' }} />
                    <Bar name="Count" dataKey="count" fill="rgb(var(--sage))" radius={[5, 5, 0, 0]} />
                  </BarChart></ResponsiveContainer>
                </div>
                <figcaption className="text-xs text-muted">{r.visible_features.length} visible features and {r.possible_conditions.length} tentative categories recorded. The bars count report entries.</figcaption>
              </figure>}
              <h3 className="mb-1.5 mt-4 text-sm font-semibold uppercase tracking-wider text-muted">Visible features</h3>
              <List items={r.visible_features} empty="No specific features described." />
              <h3 className="mb-1.5 mt-4 text-sm font-semibold uppercase tracking-wider text-muted">Image quality</h3>
              <p className="capitalize">{r.image_quality.overall}</p>
              <List items={[...r.image_quality.notes, ...(obs?.quality_warnings ?? [])]} empty="" />
            </Section>

            <Section letter="B" title="Possible visual categories (tentative)">
              {r.possible_conditions.length ? (
                <div className="space-y-5">
                  {r.possible_conditions.map((c) => (
                    <div key={c.name}>
                      <h3 className="font-display text-xl">{c.name}</h3>
                      <List items={c.supporting_observations} empty="" />
                      {c.uncertainty && <p className="mt-1 text-sm text-muted">Uncertainty: {c.uncertainty}</p>}
                    </div>
                  ))}
                </div>
              ) : <p className="text-muted">No tentative categories were identified.</p>}
              {r.alternative_explanations.length > 0 && <><h3 className="mb-1.5 mt-5 text-sm font-semibold uppercase tracking-wider text-muted">Alternative possibilities</h3><List items={r.alternative_explanations} /></>}
              <p className="mt-4 text-sm text-muted">These are not diagnoses. Confidence is not scored, and nothing here has been clinically validated.</p>
            </Section>

            <Section letter="C" title="Questionnaire responses">
              {obs?.questionnaire ? <dl className="grid gap-3 sm:grid-cols-2">
                {questions.map(({ key, title }) => <div key={key}><dt className="text-sm text-muted">{title}</dt><dd>{[obs.questionnaire?.[key]].flat().filter(Boolean).join(', ') || 'Skipped'}</dd></div>)}
              </dl> : <p>{[obs?.body_location, obs?.symptoms].filter(Boolean).join(' · ') || 'No questionnaire responses recorded.'}</p>}
              {r.symptoms_information && <p className="mt-3">{r.symptoms_information}</p>}
            </Section>

            <Section letter="D" title="Progression">
              {prior && <p>Previous observation {fmtDate(prior.observation_date)}. <Link className="text-accent underline" to={`/progression/${a.case_id}?from=${prior.id}&to=${a.observation_id}`}>Compare dated photographs</Link>.</p>}
              {lighting.length >= 2 && <figure className="my-4">
                <div className="h-36 min-w-0">
                  <ResponsiveContainer><LineChart data={observations}>
                    <XAxis dataKey="observation_date" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} />
                    <YAxis domain={[0, 1]} width={30} tick={{ fill: 'rgb(var(--muted))' }} />
                    <Tooltip contentStyle={{ background: 'rgb(var(--surface))' }} />
                    <Line name="Average photo brightness" dataKey="brightness" stroke="rgb(var(--accent))" />
                  </LineChart></ResponsiveContainer>
                </div>
                <figcaption className="text-xs text-muted">Average photo brightness across this case shows how lighting varies between photos.</figcaption>
              </figure>}
              <p className="text-sm text-muted">{prior ? 'The photographs support a visual review. Clinical severity and change in affected area are undetermined.' : 'An earlier photograph is needed for visual comparison. Clinical severity is undetermined.'}</p>
            </Section>

            <Section letter="E" title="Precautions and care">
              <p className="mb-3">Record changes in symptoms and any new products or exposures. For follow-up photos, use similar lighting and framing.</p>
              {obs?.questionnaire?.trigger === 'New product or material' && <p className="mb-3 text-sm">Keep a note of the new product or material to discuss with a clinician.</p>}
              {r.recommendations.length > 0 && <List items={r.recommendations} />}
              <h3 className="mb-1.5 mt-4 font-semibold">When to seek medical care</h3>
              <p>Arrange a dermatology visit if the concern persists or keeps returning. Seek prompt care for rapidly spreading, painful or blistering skin changes, or a rash with fever. Seek emergency care for trouble breathing or swallowing.</p>
              <a className="text-sm text-accent underline" href="https://www.aad.org/news/signs-your-rash-needs-medical-attention">American Academy of Dermatology guidance</a>
              <h3 className="mb-1.5 mt-4 text-sm font-semibold uppercase tracking-wider text-muted">Limitations</h3>
              <List items={r.limitations} />
            </Section>

            <Section letter="F" title="Observation record">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
                <dt className="text-muted">Analysis date</dt><dd>{fmtDate(a.completed_at ?? a.created_at)}</dd>
                <dt className="text-muted">Observation date</dt><dd>{fmtDate(a.observation_date)}</dd>
                <dt className="text-muted">Case</dt><dd>{a.case_id ? <Link className="text-accent underline" to={`/cases/${a.case_id}`}>{a.case_title}</Link> : '—'}</dd>
                <dt className="text-muted">Assessment system</dt><dd>DARPAN</dd>
                <dt className="text-muted">Status</dt><dd className="capitalize">{a.status}</dd>
              </dl>
            </Section>
          </>
        )}


        <div className="flex flex-wrap gap-3 border-t border-line pt-6">
          {a.case_id && <DLink variant="ghost" to={`/cases/${a.case_id}`}>Saved to case</DLink>}
          {a.case_id && <DLink variant="ghost" to={`/progression/${a.case_id}`}>Compare</DLink>}
          {a.status === 'completed' && <DButton variant="secondary" onClick={report}><Download className="h-4 w-4" aria-hidden />Download Report</DButton>}
          <DLink to={a.case_id ? `/analysis/new?case=${a.case_id}` : '/analysis/new'}>Analyse Another Image</DLink>
        </div>
        <Disclaimer />
      </div>
    </div>
  )
}
