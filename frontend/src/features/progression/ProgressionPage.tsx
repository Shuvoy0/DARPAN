import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DLink } from '../../components/buttons/DButton'
import { Disclaimer, EmptyState, ErrorState, Spinner } from '../../components/feedback/States'
import { useCases } from '../../hooks/useData'
import { api } from '../../services/api'
import type { Observation } from '../../types'
import { fmtDate } from '../../utils/format'

function describeFeatures(earlier: string[] = [], later: string[] = []) {
  if (!earlier.length || !later.length) return 'There are too few conclusive descriptions to assess visible changes reliably.'
  const normalize = (text: string) => text.trim().toLowerCase().replace(/[.!]$/, '')
  const before = new Set(earlier.map(normalize))
  const after = new Set(later.map(normalize))
  const same = later.filter((text) => before.has(normalize(text)))
  const added = later.filter((text) => !before.has(normalize(text)))
  const omitted = earlier.filter((text) => !after.has(normalize(text)))
  return [
    same.length ? `Both assessments describe ${same.join(', ')}.` : 'The assessments have no matching feature descriptions.',
    added.length ? `Only the later assessment records ${added.join(', ')}.` : '',
    omitted.length ? `Only the earlier assessment records ${omitted.join(', ')}.` : '',
    'Lighting, framing and wording can account for these differences. An omitted feature may still be present.',
  ].filter(Boolean).join(' ')
}

function CompareSlider({ before, after }: { before: Observation; after: Observation }) {
  const [pos, setPos] = useState(50)
  const ar = (before.width ?? 4) / (before.height ?? 3)
  return (
    <div>
      <div className="relative mx-auto select-none overflow-hidden rounded-3xl bg-navy" style={{ aspectRatio: ar, maxHeight: '65vh', width: `min(100%, calc(65vh * ${ar}))` }}>
        <img src={before.image_url} alt={`Before: ${fmtDate(before.observation_date)}`} className="absolute inset-0 h-full w-full object-contain" draggable={false} />
        <img src={after.image_url} alt={`After: ${fmtDate(after.observation_date)}`} className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} draggable={false} />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-highlight shadow-[0_0_12px_2px_rgb(215_110_118/.7)]" style={{ left: `${pos}%` }} />
        <span className="absolute left-3 top-3 rounded-lg bg-navy/70 px-2 py-1 text-xs text-white">{fmtDate(before.observation_date)}</span>
        <span className="absolute right-3 top-3 rounded-lg bg-navy/70 px-2 py-1 text-xs text-white">{fmtDate(after.observation_date)}</span>
      </div>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(+e.target.value)} aria-label="Comparison slider position" className="mx-auto mt-4 block w-full max-w-md accent-brand" />
    </div>
  )
}

export default function ProgressionPage() {
  const { caseId } = useParams()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const cases = useCases()
  const prog = useQuery({ queryKey: ['progression', caseId], queryFn: () => api.progression.get(caseId!), enabled: !!caseId })
  const [from, setFrom] = useState(''), [to, setTo] = useState('')
  const obs = prog.data?.observations ?? []
  useEffect(() => {
    const observations = prog.data?.observations ?? []
    const fromParam = params.get('from'), toParam = params.get('to')
    if (fromParam && toParam && fromParam !== toParam &&
        observations.some((o) => o.id === fromParam) && observations.some((o) => o.id === toParam)) {
      setFrom(fromParam)
      setTo(toParam)
    } else {
      setFrom(observations[observations.length - 2]?.id ?? '')
      setTo(observations[observations.length - 1]?.id ?? '')
    }
  }, [prog.data, params])
  const cmp = useQuery({ queryKey: ['cmp', caseId, from, to], queryFn: () => api.progression.compare(caseId!, from, to), enabled: !!caseId && !!from && !!to && from !== to })

  if (!caseId) {
    if (cases.isLoading) return <Spinner />
    return (
      <div>
        <p className="eyebrow">Progression</p><h1 className="mb-6 mt-2 text-4xl">Choose a case to review</h1>
        {!cases.data?.length ? <EmptyState title="No cases yet" text="Add observations to a case to compare them over time." action={<DLink to="/analysis/new">New analysis</DLink>} /> : (
          <ul className="divide-y divide-line border-y border-line">{cases.data.map((c) => <li key={c.id}><Link to={`/progression/${c.id}`} className="flex justify-between py-4 hover:text-accent"><span className="font-display text-xl">{c.title}</span><span className="text-sm text-muted">{c.observation_count} observations</span></Link></li>)}</ul>
        )}
      </div>
    )
  }
  if (prog.isLoading) return <Spinner />
  if (prog.error || !prog.data) return <ErrorState message="Couldn’t load this case." onRetry={() => prog.refetch()} />
  const p = prog.data
  const brightness = obs.filter((o) => o.brightness != null)
  const rgb = cmp.data?.whole_image_colour_shift_rgb
  const colour = rgb?.map((change, i) => ({ channel: ['Red', 'Green', 'Blue'][i], change }))
  const a = obs.find((o) => o.id === (cmp.data?.from.id ?? from)), b = obs.find((o) => o.id === (cmp.data?.to.id ?? to))

  return (
    <div className="space-y-10">
      <div>
        <p className="eyebrow">Progression</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3"><h1 className="text-4xl">{p.case.title}</h1><button className="text-sm text-accent underline" onClick={() => nav('/progression')}>Choose another case</button></div>
        <p className="mt-2 max-w-2xl text-sm text-muted">Automated comparisons here are <strong>preliminary visual comparisons</strong> of photographs, not medical conclusions. Lighting, distance, angle and camera all change how a photo looks.</p>
      </div>

      {obs.length < 2 ? <EmptyState title="At least two observations are needed" text="Add another dated photograph to this case to compare." action={<DLink to={`/analysis/new?case=${caseId}`}>Add observation</DLink>} /> : (
        <>
          <section aria-labelledby="tl">
            <h2 id="tl" className="mb-3 text-2xl">Timeline</h2>
            <ol className="flex gap-4 overflow-x-auto pb-3">
              {obs.map((o) => (
                <li key={o.id} className="w-32 shrink-0">
                  <img src={o.thumb_url} alt={`Photograph from ${fmtDate(o.observation_date)}`} loading="lazy" className={`aspect-square w-full rounded-2xl object-cover ring-2 ${o.id === from ? 'ring-brand' : o.id === to ? 'ring-highlight' : 'ring-transparent'}`} />
                  <p className="mt-1 text-xs">{fmtDate(o.observation_date)}</p>
                  <div className="mt-1 flex gap-1 text-xs"><button className="rounded bg-surface2 px-2 py-0.5 aria-pressed:bg-sage aria-pressed:text-white" onClick={() => setFrom(o.id)} aria-pressed={o.id === from}>Before</button><button className="rounded bg-surface2 px-2 py-0.5 aria-pressed:bg-sage aria-pressed:text-white" onClick={() => setTo(o.id)} aria-pressed={o.id === to}>After</button></div>
                </li>
              ))}
            </ol>
          </section>

          {a && b && from !== to && (
            <section aria-labelledby="cmp" className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
              <div><h2 id="cmp" className="mb-3 text-2xl">Side by side</h2><CompareSlider before={cmp.data?.from ?? a} after={cmp.data?.to ?? b} /></div>
              <div>
                <h2 className="mb-3 text-2xl">Preliminary visual comparison</h2>
                {cmp.isLoading && <Spinner />}
                {cmp.error && <ErrorState message="Couldn’t compare these observations." onRetry={() => cmp.refetch()} />}
                {cmp.data && (
                  <div className="space-y-4 text-sm">
                    <p><strong>{cmp.data.days_between}</strong> days between photographs.</p>
                    {cmp.data.warnings.length ? <div className="rounded-2xl border border-[#c98a00]/50 p-4" role="status"><p className="mb-1 font-medium">Comparability warning</p><ul className="list-disc space-y-1 pl-5">{cmp.data.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div> : <p className="rounded-2xl bg-surface2 p-4">The two photos have broadly similar brightness, sharpness and framing.</p>}
                    <p><span className="text-muted">Whole-image average colour shift (R, G, B):</span> {cmp.data.whole_image_colour_shift_rgb ? cmp.data.whole_image_colour_shift_rgb.map((v) => (v > 0 ? '+' : '') + v).join(', ') : 'Not available'}</p>
                    <h3 className="font-semibold">Recorded visual features</h3>
                    <dl className="grid gap-3 sm:grid-cols-2">
                      {([[cmp.data.from, cmp.data.from_features], [cmp.data.to, cmp.data.to_features]] as const).map(([observation, features]) => (
                        <div key={observation.id} className="rounded-xl bg-surface2 p-3">
                          <dt className="font-semibold">{fmtDate(observation.observation_date)}</dt>
                          <dd>{features?.join('; ') || 'No conclusive features recorded.'}</dd>
                          {observation.questionnaire?.appearance && <dd>Reported appearance: {observation.questionnaire.appearance}</dd>}
                          {observation.questionnaire?.change && <dd>Reported change: {observation.questionnaire.change}</dd>}
                        </div>
                      ))}
                    </dl>
                    <p>{describeFeatures(cmp.data.from_features, cmp.data.to_features)}</p>
                    <p className="font-medium">Clinical trend undetermined</p>
                    <p className="text-muted">{cmp.data.note}</p>
                  </div>
                )}
              </div>
            </section>
          )}

          <section className="grid gap-8 md:grid-cols-2" aria-label="Charts">
            {colour && <div><h2 className="mb-3 text-2xl">Whole-photo colour shift</h2>
              <div className="h-48"><ResponsiveContainer><BarChart data={colour}>
                <XAxis dataKey="channel" tick={{ fill: 'rgb(var(--muted))' }} /><YAxis tick={{ fill: 'rgb(var(--muted))' }} />
                <Tooltip contentStyle={{ background: 'rgb(var(--surface))' }} /><Bar dataKey="change" name="Difference in mean channel value" fill="rgb(var(--sage))" />
              </BarChart></ResponsiveContainer></div>
              <p className="text-xs text-muted">Change in average colour across each entire photograph. Lighting, background and framing can change these values.</p>
            </div>}
            <div><h2 className="mb-3 text-2xl">Observations per month</h2>
              <div className="h-48"><ResponsiveContainer><BarChart data={p.per_month}><CartesianGrid strokeDasharray="3 3" stroke="#a88e90" strokeOpacity={0.25} /><XAxis dataKey="month" tick={{ fontSize: 12, fill: 'rgb(var(--muted))' }} /><YAxis allowDecimals={false} width={28} tick={{ fontSize: 12, fill: 'rgb(var(--muted))' }} /><Tooltip contentStyle={{ background: 'rgb(var(--surface))' }} formatter={(v) => [v, 'Observations']} /><Bar dataKey="count" fill="rgb(var(--brand))" radius={[6, 6, 0, 0]} animationDuration={800} /></BarChart></ResponsiveContainer></div></div>
            <div><h2 className="mb-3 text-2xl">Photo conditions</h2>
              {brightness.length >= 2 ? <div className="h-48"><ResponsiveContainer><LineChart data={obs.map((o) => ({ date: o.observation_date, brightness: o.brightness, id: o.id }))}><CartesianGrid strokeDasharray="3 3" stroke="#a88e90" strokeOpacity={0.25} /><XAxis dataKey="date" tick={{ fontSize: 11, fill: 'rgb(var(--muted))' }} /><YAxis domain={[0, 1]} width={32} tick={{ fontSize: 12, fill: 'rgb(var(--muted))' }} /><Tooltip contentStyle={{ background: 'rgb(var(--surface))' }} formatter={(v) => [Number(v).toFixed(2), 'Brightness (0–1)']} /><Line type="monotone" dataKey="brightness" stroke="rgb(var(--highlight))" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} animationDuration={800} /></LineChart></ResponsiveContainer></div> : <p className="text-sm text-muted">At least two brightness readings are needed.</p>}
              <p className="mt-1 text-xs text-muted">Average image brightness per photo — a check on lighting consistency, not a measure of your skin.</p></div>
          </section>
          <p className="text-sm text-muted">{p.measurements_note}</p>
        </>
      )}
      <Disclaimer />
    </div>
  )
}
