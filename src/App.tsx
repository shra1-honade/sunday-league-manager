import { BarChart3, BookOpen, CalendarDays, House, Settings as Cog, Shirt, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { ConfirmHost } from './components/Confirm'
import Dashboard from './pages/Dashboard'
import Guide from './pages/Guide'
import MatchDetail from './pages/MatchDetail'
import Matches from './pages/Matches'
import Settings from './pages/Settings'
import Squad from './pages/Squad'
import Stats from './pages/Stats'
import Tactics from './pages/Tactics'
import { useStore } from './store'
import { useSync, type SyncStatus } from './sync'

const NAV: [string, string, ReactNode][] = [
  ['/', 'Home', <House key="h" size={22} />],
  ['/tactics', 'Board', <Shirt key="b" size={22} />],
  ['/matches', 'Matches', <CalendarDays key="m" size={22} />],
  ['/squad', 'Squad', <Users key="s" size={22} />],
  ['/stats', 'Stats', <BarChart3 key="t" size={22} />],
]

const DOT: Record<SyncStatus, string> = {
  local: 'bg-draw', connecting: 'bg-kit animate-pulse', saved: 'bg-win',
  saving: 'bg-fit-ok animate-pulse', offline: 'bg-loss', readonly: 'bg-draw', error: 'bg-loss',
}

function Crest({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'FC'
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true" className="shrink-0">
      <path d="M20 1.5 37 7v15c0 11-7.6 19-17 22.5C10.6 41 3 33 3 22V7z" fill="var(--color-kit)" />
      <path d="M20 1.5 37 7v15c0 11-7.6 19-17 22.5V1.5z" fill="var(--color-kit-deep)" />
      <path d="M3 17h34" stroke="#fff" strokeWidth="2.2" />
      <text x="20" y="34" textAnchor="middle" fontFamily="Barlow Semi Condensed, sans-serif" fontWeight="700" fontSize="13" fill="#fff">{initials}</text>
    </svg>
  )
}

function SyncState({ compact = false }: { compact?: boolean }) {
  const { status, message } = useSync()
  return (
    <span className="flex items-center gap-2 text-sm text-muted" title={message} aria-live="polite">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[status]}`} />
      {!compact && <span className="truncate">{message}</span>}
    </span>
  )
}

export default function App() {
  const status = useSync((s) => s.status)
  const message = useSync((s) => s.message)
  const teamName = useStore((s) => s.teamName)

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-paper px-3 py-5 lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <Crest name={teamName} />
          <span className="font-cond text-lg font-bold leading-tight">{teamName}</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {[...NAV, ['/guide', 'Formations explained', <BookOpen key="g" size={22} />] as [string, string, ReactNode], ['/settings', 'Settings', <Cog key="c" size={22} />] as [string, string, ReactNode]].map(([to, label, icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-[10px] px-3 font-semibold transition-colors duration-150 ${isActive ? 'bg-kit-wash text-kit-deep' : 'text-muted hover:bg-chalk hover:text-ink'}`
              }
            >
              {icon}
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto px-2"><SyncState /></div>
      </aside>

      <div className="min-w-0">
        {/* Phone top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2.5 border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
          <Crest name={teamName} size={28} />
          <span className="min-w-0 flex-1 truncate font-cond text-lg font-bold">{teamName}</span>
          <SyncState compact />
          <NavLink to="/guide" aria-label="Formations explained" className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-chalk">
            <BookOpen size={22} />
          </NavLink>
          <NavLink to="/settings" aria-label="Settings" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-chalk">
            <Cog size={22} />
          </NavLink>
        </header>

        {(status === 'offline' || status === 'error' || status === 'readonly') && (
          <div role="status" className="border-b border-bib/30 bg-bib/10 px-4 py-2 text-center text-sm font-medium text-ink">{message}</div>
        )}

        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8">
          {status === 'connecting' ? (
            <div className="space-y-4" aria-busy="true" aria-label="Loading your team">
              <div className="h-9 w-56 animate-pulse rounded-lg bg-line/70" />
              <div className="h-40 animate-pulse rounded-2xl bg-line/50" />
              <div className="h-64 animate-pulse rounded-2xl bg-line/40" />
            </div>
          ) : (
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/tactics" element={<Tactics />} />
              <Route path="/matches" element={<Matches />} />
              <Route path="/matches/:id" element={<MatchDetail />} />
              <Route path="/squad" element={<Squad />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/guide" element={<Guide />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          )}
        </main>

        {/* Phone tab bar */}
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          {NAV.map(([to, label, icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${isActive ? 'text-kit' : 'text-muted'}`
              }
            >
              {icon}
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <ConfirmHost />
    </div>
  )
}
