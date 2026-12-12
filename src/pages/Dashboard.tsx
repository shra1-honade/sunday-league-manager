import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Empty, InsightList, ResultChip, Stat } from '../components/ui'
import { demoData } from '../lib/demo'
import { teamTrends } from '../lib/insights'
import { suggestFormations } from '../lib/lineup'
import { formString, playerStats, teamRecord } from '../lib/stats'
import { useStore } from '../store'

export default function Dashboard() {
  const { players, matches, teamName, replaceAll } = useStore()
  const rec = useMemo(() => teamRecord(matches), [matches])
  const form = formString(matches)
  const trends = useMemo(() => teamTrends(matches), [matches])
  const active = players.filter((p) => p.active)
  const best = useMemo(() => (active.length ? suggestFormations(active, players, matches)[0] : null), [active, players, matches])
  const ps = useMemo(() => playerStats(players, matches), [players, matches])
  const scorers = players
    .map((p) => ({ p, s: ps.get(p.id)! }))
    .filter((x) => x.s.goals > 0)
    .sort((a, b) => b.s.goals - a.s.goals || b.s.assists - a.s.assists)
    .slice(0, 5)
  const next = matches.filter((m) => m.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))[0]

  if (players.length === 0) {
    return (
      <Empty>
        <p className="mb-3 text-base text-slate-200">Welcome to Sunday League Manager</p>
        <p className="mb-4">Add your squad, build a team sheet, log results — the assistant learns which shapes and players work.</p>
        <div className="flex justify-center gap-2">
          <Link to="/squad"><Button variant="primary">Add players</Button></Link>
          <Button onClick={() => replaceAll(demoData())}>Try with demo data</Button>
        </div>
      </Empty>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{teamName}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Played" value={rec.p} />
        <Stat label="W-D-L" value={`${rec.w}-${rec.d}-${rec.l}`} />
        <Stat label="Goals" value={`${rec.gf}–${rec.ga}`} sub={`GD ${rec.gf - rec.ga >= 0 ? '+' : ''}${rec.gf - rec.ga}`} />
        <Stat label="Points / game" value={rec.ppg.toFixed(2)} />
        <Stat label="Form" value={<span className="flex gap-1">{form.length ? form.map((r, i) => <ResultChip key={i} r={r} />) : '–'}</span>} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Next match">
          {next ? (
            <Link to={`/matches/${next.id}`} className="block hover:opacity-80">
              <div className="text-lg font-semibold">{next.venue === 'H' ? 'vs' : '@'} {next.opponent}</div>
              <div className="text-sm text-slate-400">{next.date} · {next.formationId}</div>
            </Link>
          ) : (
            <p className="text-sm text-slate-400">Nothing planned. <Link className="text-emerald-400 underline" to="/tactics">Pick a team</Link></p>
          )}
        </Card>
        <Card title="Assistant pick">
          {best ? (
            <>
              <div className="text-lg font-semibold">{best.formation.name}</div>
              <ul className="mt-1 space-y-0.5 text-xs text-slate-400">{best.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              <Link to="/tactics" className="mt-2 inline-block text-sm text-emerald-400 underline">Open tactics board</Link>
            </>
          ) : <p className="text-sm text-slate-400">No active players.</p>}
        </Card>
        <Card title="Top scorers">
          {scorers.length ? (
            <ol className="space-y-1 text-sm">
              {scorers.map(({ p, s }) => (
                <li key={p.id} className="flex justify-between">
                  <span>{p.name}</span>
                  <span className="tabular-nums text-slate-400">{s.goals}G {s.assists}A</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-slate-400">No goals logged yet.</p>}
        </Card>
      </div>

      <Card title="Trends"><InsightList items={trends} /></Card>
    </div>
  )
}
