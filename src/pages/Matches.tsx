import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, Empty, ResultChip } from '../components/ui'
import { resultOf } from '../lib/stats'
import { statsFromLineup, uid, useStore } from '../store'
import type { Match } from '../types'

export default function Matches() {
  const { matches, draft, players, upsertMatch } = useStore()
  const navigate = useNavigate()
  const sorted = matches.slice().sort((a, b) => b.date.localeCompare(a.date))

  function logResult() {
    const inXI = new Set(Object.values(draft.assignments).filter(Boolean))
    const bench = players.filter((p) => p.active && !draft.unavailable.includes(p.id) && !inXI.has(p.id)).map((p) => p.id)
    const m: Match = {
      id: uid(),
      date: new Date().toLocaleDateString('en-CA'),
      opponent: '',
      venue: 'H',
      status: 'played',
      formationId: draft.formationId,
      lineup: { ...draft.assignments },
      bench,
      goalsFor: 0,
      goalsAgainst: 0,
      stats: statsFromLineup(draft.formationId, draft.assignments, bench),
      notes: '',
      whatWorked: '',
      toImprove: '',
    }
    upsertMatch(m)
    navigate(`/matches/${m.id}`)
  }

  return (
    <Card
      title="Matches"
      action={<Button variant="primary" onClick={logResult}>+ Log a result</Button>}
    >
      <p className="mb-3 text-xs text-slate-400">
        Plan a match from the Tactics board, or log a result here (it starts from your current team sheet).
      </p>
      {sorted.length === 0 ? (
        <Empty>No matches yet.</Empty>
      ) : (
        <ul className="divide-y divide-slate-800">
          {sorted.map((m) => (
            <li key={m.id}>
              <Link to={`/matches/${m.id}`} className="flex items-center gap-3 px-1 py-2.5 hover:bg-slate-800/50">
                {m.status === 'played' ? (
                  <ResultChip r={resultOf(m)} />
                ) : (
                  <span className="inline-flex h-6 items-center rounded bg-sky-800 px-1.5 text-[10px] font-bold uppercase">Plan</span>
                )}
                <span className="w-24 text-xs tabular-nums text-slate-400">{m.date}</span>
                <span className="flex-1 truncate font-medium">
                  {m.venue === 'H' ? 'vs' : '@'} {m.opponent || 'Unknown'}
                </span>
                <span className="text-xs text-slate-500">{m.formationId}</span>
                {m.status === 'played' && (
                  <span className="w-12 text-right font-bold tabular-nums">{m.goalsFor}–{m.goalsAgainst}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
