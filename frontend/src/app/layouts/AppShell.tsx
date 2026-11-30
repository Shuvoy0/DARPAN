import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, ChevronsLeft, ChevronsRight, FolderOpen, GalleryHorizontal, LayoutDashboard, LogOut, Menu, Plus, Settings, X } from 'lucide-react'
import { ReactNode, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ThemeToggle } from '../../components/buttons/ThemeToggle'
import { Wordmark } from '../../components/navigation/Wordmark'
import { api } from '../../services/api'
import type { User } from '../../types'

const NAV = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/analysis/new', label: 'New Analysis', icon: Plus },
  { to: '/cases', label: 'My Cases', icon: FolderOpen },
  { to: '/journey', label: 'The Path You Covered', icon: GalleryHorizontal },
  { to: '/progression', label: 'Progression', icon: Activity },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
]

export function AppShell({ user, children }: { user: User; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const qc = useQueryClient()
  const fullBleed = loc.pathname === '/journey'

  const logout = async () => {
    await api.auth.logout().catch(() => undefined)
    qc.clear()
    nav('/login')
  }

  const links = (onClick?: () => void, showLabels = true) => (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} onClick={onClick} title={label}
          className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>
          <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
          {showLabels && <span className="truncate">{label}</span>}
        </NavLink>
      ))}
    </nav>
  )

  return (
    <div className="flex min-h-screen">
      <aside className={`sticky top-0 hidden h-screen shrink-0 flex-col justify-between bg-brand-deep p-3 transition-[width] duration-300 md:flex dark:bg-[#391b20] ${collapsed ? 'w-[72px]' : 'w-64'}`}>
        <div>
          <div className="mb-6 flex h-12 items-center px-2">{collapsed ? <span className="font-display text-xl text-white">D</span> : <Wordmark to="/dashboard" light />}</div>
          {links(undefined, !collapsed)}
        </div>
        <div className="flex flex-col gap-1">
          <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"><LogOut className="h-[18px] w-[18px]" aria-hidden />{!collapsed && 'Sign out'}</button>
          <button onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/50 hover:text-white">
            {collapsed ? <ChevronsRight className="h-[18px] w-[18px]" /> : <><ChevronsLeft className="h-[18px] w-[18px]" />Collapse</>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 md:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <span className="md:hidden"><Wordmark to="/dashboard" /></span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:block">{user.full_name}</span>
            <ThemeToggle />
          </div>
        </header>
        <AnimatePresence mode="wait">
          <motion.main key={loc.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className={fullBleed ? 'flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8'}>
            {!user.email_verified && !fullBleed && <VerifyBanner />}
            {children}
          </motion.main>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-navy/60" onClick={() => setDrawer(false)} />
            <motion.div className="absolute inset-y-0 left-0 flex w-72 flex-col justify-between bg-brand-deep p-4" initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ duration: 0.22 }}>
              <div>
                <div className="mb-6 flex items-center justify-between"><Wordmark to="/dashboard" light /><button onClick={() => setDrawer(false)} aria-label="Close menu" className="text-white"><X /></button></div>
                {links(() => setDrawer(false))}
              </div>
              <button onClick={logout} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/70"><LogOut className="h-[18px] w-[18px]" />Sign out</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function VerifyBanner() {
  const [sent, setSent] = useState(false)
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface2 px-4 py-3 text-sm">
      <span>Please verify your email address. In development the link is printed in the backend console.</span>
      <button className="font-medium text-accent underline" disabled={sent} onClick={() => api.auth.resendVerification().then(() => setSent(true))}>{sent ? 'Sent' : 'Resend link'}</button>
    </div>
  )
}
