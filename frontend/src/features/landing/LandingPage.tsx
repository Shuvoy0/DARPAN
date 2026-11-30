import { motion } from 'framer-motion'
import { ArrowRight, Camera, FolderClock, ScanSearch, ShieldCheck } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { DLink } from '../../components/buttons/DButton'
import { ThemeToggle } from '../../components/buttons/ThemeToggle'
import { Wordmark } from '../../components/navigation/Wordmark'

const Keratinocyte = lazy(() => import('../../three/cells/Keratinocyte'))

const steps = [
  { icon: Camera, title: 'Upload', text: 'Add a dated photograph to a case. Preview, crop and confirm before anything is stored.' },
  { icon: ScanSearch, title: 'Analyse', text: 'A cautious AI description of what is visible, with its uncertainty and limits spelled out.' },
  { icon: FolderClock, title: 'Track', text: 'Revisit every observation in order and compare photographs side by side.' },
]

export function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-bg">
      <header className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <Wordmark />
        <nav className="flex items-center gap-5" aria-label="Site">
          <a href="#how" className="hidden text-sm text-muted hover:text-ink sm:block">How it works</a>
          <Link to="/login" className="text-sm font-medium hover:text-accent">Sign in</Link>
          <ThemeToggle />
        </nav>
      </header>

      <section className="relative mx-auto grid min-h-[calc(100vh-5rem)] max-w-7xl items-center gap-4 px-6 pb-10 lg:grid-cols-2">
        <div className="pointer-events-none absolute inset-0 -z-0 opacity-70" aria-hidden style={{ background: 'radial-gradient(60% 60% at 75% 45%, rgb(176 26 0 / .18), transparent 70%)' }} />
        <motion.div className="relative z-10" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <p className="eyebrow mb-5">Skin monitoring · prototype</p>
          <h1 className="text-5xl leading-[1.05] text-brand-deep sm:text-6xl lg:text-7xl dark:text-ink">Understand how your skin changes, one dated photograph at a time.</h1>
          <p className="mt-6 max-w-lg text-lg text-muted">DARPAN keeps a private visual record of a skin concern, offers a careful AI description of each photo, and lets you look back across time.</p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <DLink to="/signup">Get Started <ArrowRight className="h-4 w-4" aria-hidden /></DLink>
            <a href="#how" className="text-sm font-medium text-ink underline decoration-accent decoration-2 underline-offset-4">Explore DARPAN</a>
          </div>
          <p className="mt-8 text-sm text-muted">A skin-monitoring prototype, not a medical diagnosis.</p>
        </motion.div>

        <div className="relative z-0 h-[62vh] min-h-[380px] lg:h-[78vh]">
          <Suspense fallback={<div className="flex h-full items-center justify-center text-muted">Loading 3D cell…</div>}>
            <Keratinocyte />
          </Suspense>
          <p className="pointer-events-none absolute right-2 top-2 max-w-[14rem] text-right text-[11px] leading-snug text-muted">Illustrative 3D keratinocyte, procedurally modelled — not a precise biological reconstruction. Drag to rotate.</p>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-6 py-24">
        <p className="eyebrow">How DARPAN works</p>
        <h2 className="mt-3 max-w-2xl text-4xl sm:text-5xl">Upload. Analyse. Track.</h2>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="border-t border-line pt-6">
              <span className="font-display text-sm text-muted">0{i + 1}</span>
              <Icon className="my-4 h-7 w-7 text-accent" aria-hidden />
              <h3 className="font-display text-2xl">{title}</h3>
              <p className="mt-2 text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-surface2 py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-2">
          <div>
            <p className="eyebrow">Built around your history</p>
            <h2 className="mt-3 text-4xl">Cases keep observations together.</h2>
          </div>
          <p className="text-lg text-muted">Each concern lives in its own case. Every photograph carries a date, a body-site note and its own analysis, so “what did this look like in October?” always has an answer — and you can revisit it all in <em className="font-display not-italic text-ink">The Path You Covered</em>.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex items-start gap-5">
          <ShieldCheck className="mt-1 h-8 w-8 shrink-0 text-accent" aria-hidden />
          <div>
            <p className="eyebrow">Responsible AI</p>
            <h2 className="mt-3 text-4xl">Informational, never a diagnosis.</h2>
            <p className="mt-4 max-w-2xl text-lg text-muted">Results are preliminary descriptions of a photograph with stated uncertainty. They don’t measure depth, severity or cause, and they never replace a qualified dermatologist. Your photographs stay private and are sent to an external assessment service only when you press Analyse.</p>
          </div>
        </div>
      </section>

      <section className="bg-brand-deep py-20 text-center dark:bg-[#391b20]">
        <h2 className="mx-auto max-w-2xl px-6 text-4xl text-white">Start your first observation.</h2>
        <div className="mt-8"><DLink to="/signup" variant="secondary">Create Account</DLink></div>
      </section>
      <footer className="px-6 py-8 text-center text-xs text-muted">© DARPAN — academic prototype. Not a medical device.</footer>
    </div>
  )
}
