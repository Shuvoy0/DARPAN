import { ChevronLeft, ChevronRight, LayoutGrid, Pause, Play, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DLink } from '../../components/buttons/DButton'
import { ErrorState, Spinner } from '../../components/feedback/States'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useObservations } from '../../hooks/useData'
import type { RingCtrl } from '../../three/gallery/ImageRing'
import { fmtDate } from '../../utils/format'

const ImageRing = lazy(() => import('../../three/gallery/ImageRing').then((m) => ({ default: m.ImageRing })))
const RING_MAX = 18
const EMPTY: NonNullable<ReturnType<typeof useObservations>['data']> = []
const BG = 'radial-gradient(ellipse at 50% 45%, #50252b 0%, #261a1c 55%, #191315 100%)'

export default function JourneyPage() {
  const { data, isLoading, error, refetch } = useObservations()
  const reduced = useReducedMotion()
  const ctrl = useRef<RingCtrl>({ angle: 0, vel: 0, dragging: false, lastInteract: -9999, paused: false, speed: 1, step: 0, moved: 0, hover: null, reduced, lastX: 0, lastT: 0 })
  const [paused, setPaused] = useState(false), [speed, setSpeed] = useState(1)
  const [view, setView] = useState<'ring' | 'grid'>('ring')
  const [sel, setSel] = useState<string | null>(null), [hover, setHover] = useState<string | null>(null)
  const prevPaused = useRef(false)
  const [fCase, setFCase] = useState(''), [fStatus, setFStatus] = useState(''), [sort, setSort] = useState<'desc' | 'asc'>('desc')

  useEffect(() => { ctrl.current.paused = paused }, [paused])
  useEffect(() => { ctrl.current.speed = speed }, [speed])
  useEffect(() => { ctrl.current.reduced = reduced }, [reduced])

  const all = data ?? EMPTY
  const ringItems = useMemo(() => all.slice(0, RING_MAX).map((o) => ({ id: o.id, thumb: o.thumb_url, image: o.image_url, label: `${fmtDate(o.observation_date)} · ${o.case_title}` })), [all])
  const byId = useMemo(() => Object.fromEntries(all.map((o) => [o.id, o])), [all])
  const hovered = hover ? byId[hover] : null
  const selected = sel ? byId[sel] : null
  const open = (id: string) => { prevPaused.current = paused; setPaused(true); setSel(id) }
  const close = () => { setSel(null); setPaused(prevPaused.current) }
  const step = (d: number) => { ctrl.current.step += (d * Math.PI * 2) / Math.max(1, ringItems.length); ctrl.current.lastInteract = performance.now() }

  if (isLoading) return <div className="min-h-[60vh]" style={{ background: BG }}><Spinner /></div>
  if (error) return <ErrorState message="Couldn’t load your photographs." onRetry={() => refetch()} />

  const title = (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center text-center">
      <div aria-hidden className="absolute left-0 right-0 top-1/2 h-px bg-gradient-to-r from-transparent via-highlight to-transparent opacity-70 blur-[1px]" />
      <h1 className="font-display font-semibold uppercase leading-[0.95] tracking-[0.04em] drop-shadow-[0_4px_24px_rgba(0,0,0,.6)]" style={{ fontSize: 'clamp(2.4rem, 7.5vw, 6.5rem)' }}>
        <span className="block bg-gradient-to-b from-[#ffd8d3] to-[#d76e76] bg-clip-text text-transparent">The Path</span>
        <span className="block text-[#fff7f4]">You Covered</span>
      </h1>
    </div>
  )

  if (!all.length) return (
    <section className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-6" style={{ background: BG }}>
      <svg aria-hidden className="absolute h-[70%] w-[80%] text-highlight/20" viewBox="0 0 400 220" fill="none" stroke="currentColor" strokeDasharray="4 8"><ellipse cx="200" cy="110" rx="190" ry="100" /></svg>
      <div className="relative z-10 text-center">
        <h1 className="font-display text-5xl font-semibold uppercase tracking-wide text-[#fff7f4] sm:text-7xl"><span className="text-highlight">The Path</span><br />You Covered</h1>
        <p className="mx-auto my-6 max-w-md text-white/70">Your saved observations will orbit here, a quiet visual record of every photograph you add. Nothing is shown until you create it.</p>
        <DLink to="/analysis/new" variant="secondary">Add First Observation</DLink>
      </div>
    </section>
  )

  const filtered = all.filter((o) => (!fCase || o.case_id === fCase) && (!fStatus || (fStatus === 'none' ? !o.analysis_status : o.analysis_status === fStatus))).sort((a, b) => (sort === 'asc' ? 1 : -1) * a.observation_date.localeCompare(b.observation_date))
  const cases = Array.from(new Map(all.map((o) => [o.case_id, o.case_title])).entries())
  const chip = 'flex h-9 w-9 items-center justify-center rounded-full text-white/85 transition hover:bg-white/15'

  return (
    <section className="relative min-h-[calc(100vh-4rem)] overflow-hidden text-white" style={{ background: BG }}>
      {view === 'ring' ? (
        <>
          <Suspense fallback={<Spinner />}><ImageRing items={ringItems} ctrl={ctrl} onOpen={open} onHover={setHover} /></Suspense>
          {title}
          <div className="pointer-events-none absolute bottom-24 left-1/2 z-20 w-max max-w-[90%] -translate-x-1/2 rounded-xl bg-black/75 px-4 text-center text-sm text-white" aria-live="polite">
            {hovered && <div className="space-y-1 py-3">
              <p className="font-medium">{hovered.case_title}</p>
              <p>Observation {fmtDate(hovered.observation_date)} · Analysis {hovered.analysis_date ? fmtDate(hovered.analysis_date) : hovered.analysis_status ?? 'not started'}</p>
              <p>{[hovered.body_location, hovered.questionnaire?.appearance, hovered.symptoms].filter(Boolean).join(' · ') || 'No additional details recorded'}</p>
            </div>}
          </div>
          <div className="absolute inset-x-0 bottom-6 z-20 flex justify-center">
            <div className="flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-1 backdrop-blur">
              <button className={chip} onClick={() => step(-1)} aria-label="Previous photograph"><ChevronLeft className="h-4 w-4" /></button>
              <button className={chip} onClick={() => setPaused(!paused)} aria-label={paused ? 'Resume rotation' : 'Pause rotation'}>{paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</button>
              <button className={chip} onClick={() => step(1)} aria-label="Next photograph"><ChevronRight className="h-4 w-4" /></button>
              <div role="group" aria-label="Rotation speed" className="mx-1 flex rounded-full bg-black/25 p-0.5 text-xs">
                {([['Slow', 0.5], ['Normal', 1], ['Fast', 2.5]] as const).map(([l, v]) => <button key={l} aria-pressed={speed === v} onClick={() => setSpeed(v)} className={`rounded-full px-2.5 py-1 ${speed === v ? 'bg-white/90 font-medium text-navy' : 'text-white/70'}`}>{l}</button>)}
              </div>
              <button className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs text-white/90 hover:bg-white/15" onClick={() => setView('grid')}><LayoutGrid className="h-4 w-4" />Open complete gallery</button>
            </div>
          </div>
          {all.length > RING_MAX && <p className="absolute right-4 top-3 z-20 text-xs text-white/60">Ring shows your {RING_MAX} most recent photographs.</p>}
        </>
      ) : (
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="font-display text-4xl uppercase tracking-wide">The Path You Covered</h1>
            <button className="rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/20" onClick={() => setView('ring')}>Back to the ring</button>
          </div>
          <div className="mb-6 flex flex-wrap gap-3 text-sm text-ink">
            <select aria-label="Filter by case" className="input !w-auto" value={fCase} onChange={(e) => setFCase(e.target.value)}><option value="">All cases</option>{cases.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>
            <select aria-label="Filter by analysis status" className="input !w-auto" value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">Any status</option><option value="completed">Analysed</option><option value="failed">Failed</option><option value="none">Not analysed</option></select>
            <select aria-label="Sort by date" className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value as 'asc' | 'desc')}><option value="desc">Newest first</option><option value="asc">Oldest first</option></select>
          </div>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((o) => (
              <li key={o.id}><button onClick={() => open(o.id)} className="group block w-full text-left">
                <img src={o.thumb_url} loading="lazy" alt={`${o.case_title}, ${fmtDate(o.observation_date)}`} onError={(e) => { if (!e.currentTarget.src.endsWith(o.image_url)) e.currentTarget.src = o.image_url }} className="aspect-[4/3] w-full rounded-xl bg-navy object-cover ring-1 ring-white/15 transition group-hover:ring-highlight" />
                <p className="mt-2 truncate text-sm">{o.case_title}</p><p className="text-xs text-white/60">{fmtDate(o.observation_date)} · {o.analysis_status ?? 'not analysed'}</p>
              </button></li>
            ))}
          </ul>
          {!filtered.length && <p className="py-10 text-center text-white/60">No observations match these filters.</p>}
        </div>
      )}

      {selected && (
        <aside className="absolute inset-y-0 right-0 z-30 flex w-full max-w-md flex-col gap-4 overflow-y-auto bg-[#2f1d21]/95 p-5 shadow-2xl backdrop-blur" aria-label="Observation detail">
          <button onClick={close} aria-label="Close detail" className="self-end rounded-lg p-1 text-white/70 hover:text-white"><X /></button>
          <img src={selected.image_url} alt={`Original photograph from ${fmtDate(selected.observation_date)}`} className="w-full rounded-2xl" />
          <div><p className="font-display text-2xl">{fmtDate(selected.observation_date)}</p><p className="text-white/70">{selected.case_title}{selected.body_location ? ` · ${selected.body_location}` : ''}</p></div>
          <p className="text-sm text-white/70">Analysis {selected.analysis_date ? fmtDate(selected.analysis_date) : selected.analysis_status ?? 'not started'}</p>
          <div className="flex flex-wrap gap-3 text-sm">
            {selected.analysis_id && <Link className="rounded-xl bg-highlight px-4 py-2 font-medium text-navy" to={`/analysis/${selected.analysis_id}`}>View analysis</Link>}
            <Link className="rounded-xl bg-white/10 px-4 py-2" to={`/cases/${selected.case_id}`}>Case history</Link>
            <Link className="rounded-xl bg-white/10 px-4 py-2" to={`/progression/${selected.case_id}`}>Compare</Link>
          </div>
        </aside>
      )}
    </section>
  )
}
