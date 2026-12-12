import { NavLink, Route, Routes } from 'react-router-dom'
import { ConfirmHost } from './components/Confirm'
import { useSync, type SyncStatus } from './sync'
import Dashboard from './pages/Dashboard'
import MatchDetail from './pages/MatchDetail'
import Matches from './pages/Matches'
import Settings from './pages/Settings'
import Squad from './pages/Squad'
import Stats from './pages/Stats'
import Tactics from './pages/Tactics'

const NAV = [
  ['/', 'Home'],
  ['/tactics', 'Tactics'],
  ['/matches', 'Matches'],
  ['/squad', 'Squad'],
  ['/stats', 'Stats'],
  ['/settings', 'Settings'],
] as const

const DOT: Record<SyncStatus, string> = {
  local: 'bg-slate-500', connecting: 'bg-sky-400 animate-pulse', saved: 'bg-emerald-400',
  saving: 'bg-amber-400 animate-pulse', offline: 'bg-red-500', readonly: 'bg-slate-400', error: 'bg-red-500',
}

function SyncPill() {
  const { status, message } = useSync()
  return (
    <span className="ml-auto flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-400" title={message} aria-live="polite">
      <span className={`h-2 w-2 rounded-full ${DOT[status]}`} />
      <span className="hidden sm:inline">{message}</span>
    </span>
  )
}

export default function App() {
  const status = useSync((s) => s.status)
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <span className="whitespace-nowrap font-bold text-emerald-400">⚽ Sunday League</span>
          <nav className="-mx-1 flex flex-wrap gap-1">
            {NAV.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm ${isActive ? 'bg-emerald-700 text-white' : 'text-slate-300 hover:bg-slate-800'}`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <SyncPill />
        </div>
        {(status === 'offline' || status === 'error' || status === 'readonly') && (
          <div className="bg-red-950/80 px-4 py-1.5 text-center text-xs text-red-200">{useSync.getState().message}</div>
        )}
      </header>
      <main className="mx-auto max-w-6xl p-4">
        {status === 'connecting' ? (
          <div className="py-24 text-center text-slate-400">Loading your team…</div>
        ) : (
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tactics" element={<Tactics />} />
          <Route path="/matches" element={<Matches />} />
          <Route path="/matches/:id" element={<MatchDetail />} />
          <Route path="/squad" element={<Squad />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
        )}
      </main>
      <ConfirmHost />
    </div>
  )
}
