import { ChevronRight, Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Empty, ResultTile, fmtDate } from '../components/ui'
import { shapeLabel, slotsOf } from '../lib/formations'
import { resultOf } from '../lib/stats'
import { statsFromLineup, uid, useStore } from '../store'
import type { Match } from '../types'

export default function Matches() {
  const { matches, draft, players, upsertMatch } = useStore()
  const navigate = useNavigate()
  const upcoming = matches.filter((m) => m.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))
  const played = matches.filter((m) => m.status === 'played').sort((a, b) => b.date.localeCompare(a.date))

  function logResult() {
    const slots = slotsOf(draft)
    const inXI = new Set(Object.values(draft.assignments).filter(Boolean))
    const bench = players.filter((p) => p.active && !draft.unavailable.includes(p.id) && !inXI.has(p.id)).map((p) => p.id)
    const m: Match = {
      id: uid(),
      date: new Date().toLocaleDateString('en-CA'),
      opponent: '',
      venue: 'H',
      status: 'played',
      formationId: shapeLabel(slots),
      shape: slots,
      lineup: { ...draft.assignments },
      bench,
      goalsFor: 0,
      goalsAgainst: 0,
      stats: statsFromLineup(slots, draft.assignments, bench),
      notes: '',
      whatWorked: '',
      toImprove: '',
    }
    upsertMatch(m)
    navigate(`/matches/${m.id}`)
  }

  const Row = ({ m }: { m: Match }) => (
    <li>
      <Link to={`/matches/${m.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2.5 hover:bg-chalk sm:px-5">
        {m.status === 'played' ? (
          <ResultTile r={resultOf(m)} score={`${m.goalsFor}–${m.goalsAgainst}`} />
        ) : (
          <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-md border-2 border-dashed border-kit/40 px-1.5 font-cond text-sm font-bold text-kit">Next</span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{m.venue === 'H' ? 'vs' : 'at'} {m.opponent || 'Opponent not set'}</div>
          <div className="text-sm text-muted">{fmtDate(m.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div>
        </div>
        <span className="font-cond text-base font-bold text-muted">{m.formationId}</span>
        <ChevronRight size={18} className="text-muted" />
      </Link>
    </li>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl leading-none">Matches</h1>
          <p className="mt-1.5 text-muted">Plan a game from the board, or log a result straight away.</p>
        </div>
        <Button variant="primary" onClick={logResult}><Plus size={18} /> Log a result</Button>
      </div>

      {matches.length === 0 && (
        <Empty title="No matches yet" action={<Link to="/tactics"><Button>Pick a team on the board</Button></Link>}>
          Save a team from the board before kick-off, or tap “Log a result” after the final whistle.
        </Empty>
      )}

      {upcoming.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl">Coming up</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">{upcoming.map((m) => <Row key={m.id} m={m} />)}</ul>
        </section>
      )}
      {played.length > 0 && (
        <section>
          <h2 className="mb-2 text-xl">Results</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">{played.map((m) => <Row key={m.id} m={m} />)}</ul>
        </section>
      )}
    </div>
  )
}
