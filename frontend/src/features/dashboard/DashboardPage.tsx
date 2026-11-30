import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DLink } from '../../components/buttons/DButton'
import { Disclaimer, EmptyState, ErrorState, Spinner } from '../../components/feedback/States'
import { useCases, useMe, useObservations } from '../../hooks/useData'
import { fmtDate } from '../../utils/format'

export default function DashboardPage() {
  const { data: me } = useMe()
  const cases = useCases(), obs = useObservations()
  if (cases.isLoading || obs.isLoading) return <Spinner />
  if (cases.error || obs.error) return <ErrorState message="We couldn’t load your data." onRetry={() => { cases.refetch(); obs.refetch() }} />
  const cs = cases.data ?? [], os = obs.data ?? []
  const active = cs.filter((c) => c.status === 'active')
  const perMonth = Object.entries(os.reduce<Record<string, number>>((m, o) => { const k = o.observation_date.slice(0, 7); m[k] = (m[k] ?? 0) + 1; return m }, {})).sort().map(([month, count]) => ({ month, count }))
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  if (!cs.length) return (
    <EmptyState title={`${greet}, ${me?.full_name.split(' ')[0] ?? ''}`} text="You aren’t monitoring anything yet. Create your first case by adding a dated photograph." action={<DLink to="/analysis/new">Start your first observation</DLink>} />
  )

  return (
    <div className="space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">{greet}, {me?.full_name.split(' ')[0]}.</h1>
        </div>
        <DLink to="/analysis/new">New Observation</DLink>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-line border-y border-line py-5 text-center">
        {[['Active cases', active.length], ['Observations', os.length], ['Analyses completed', os.filter((o) => o.analysis_status === 'completed').length]].map(([l, v]) => (
          <div key={l as string}><dd className="font-display text-4xl">{v}</dd><dt className="mt-1 text-sm text-muted">{l}</dt></div>
        ))}
      </dl>

      <div className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="rec">
          <div className="mb-4 flex items-baseline justify-between"><h2 id="rec" className="text-2xl">Recent observations</h2><Link to="/journey" className="text-sm text-accent underline">The Path You Covered</Link></div>
          {os.length ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {os.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link to={o.analysis_id ? `/analysis/${o.analysis_id}` : `/cases/${o.case_id}`} className="group block">
                    <img src={o.thumb_url} loading="lazy" alt={`${o.case_title} on ${fmtDate(o.observation_date)}`} className="aspect-square w-full rounded-2xl object-cover transition group-hover:brightness-110" />
                    <p className="mt-2 truncate text-sm font-medium">{o.case_title}</p>
                    <p className="text-xs text-muted">{fmtDate(o.observation_date)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="text-muted">No photographs yet.</p>}
        </section>

        <section aria-labelledby="act">
          <h2 id="act" className="mb-4 text-2xl">Activity</h2>
          <div className="h-52" role="img" aria-label="Observations per month">
            <ResponsiveContainer>
              <AreaChart data={perMonth}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d76e76" stopOpacity={0.5} /><stop offset="100%" stopColor="#d76e76" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#a88e90" strokeOpacity={0.25} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={28} />
                <Tooltip formatter={(v) => [v, 'Observations']} />
                <Area type="monotone" dataKey="count" stroke="#B01A00" strokeWidth={2} fill="url(#g)" animationDuration={900} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <h2 className="mb-3 mt-8 text-2xl">Active cases</h2>
          <ul className="divide-y divide-line">
            {active.slice(0, 5).map((c) => (
              <li key={c.id}><Link to={`/cases/${c.id}`} className="flex items-center justify-between py-3 hover:text-accent"><span>{c.title}</span><span className="text-sm text-muted">{c.observation_count} · {fmtDate(c.last_observation_date)}</span></Link></li>
            ))}
            {!active.length && <li className="py-3 text-muted">No active cases.</li>}
          </ul>
        </section>
      </div>
      <Disclaimer />
    </div>
  )
}
