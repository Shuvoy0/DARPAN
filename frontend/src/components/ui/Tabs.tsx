import { ReactNode } from 'react'

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-2xl bg-surface2 p-1">
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`rounded-xl px-4 py-2 text-sm font-medium transition ${value === t.id ? 'bg-surface text-ink shadow' : 'text-muted hover:text-ink'}`}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
