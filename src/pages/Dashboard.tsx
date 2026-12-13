import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Board } from '../components/Board'
import { Button, Empty, InsightList, Panel, ResultTile } from '../components/ui'
import { fmtDate } from '../components/ui'
import { demoData } from '../lib/demo'
import { slotsOf } from '../lib/formations'
import { teamTrends } from '../lib/insights'
import { suggestFormations } from '../lib/lineup'
import { playedMatches, playerStats, resultOf, teamRecord } from '../lib/stats'
import { draftFromMatch, useStore } from '../store'

export default function Dashboard() {
  const { players, matches, replaceAll, setDraft, setOnboarded } = useStore()
  const format = useStore((s) => s.format) ?? 11
  const navigate = useNavigate()
  const rec = useMemo(() => teamRecord(matches), [matches])
  const recent = playedMatches(matches).slice(-8)
  const trends = useMemo(() => teamTrends(matches), [matches])
  const active = players.filter((p) => p.active)
  const best = useMemo(() => (active.length ? suggestFormations(active, players, matches, format)[0] : null), [active, players, matches, format])
  const ps = useMemo(() => playerStats(players, matches), [players, matches])
  const scorers = players
    .map((p) => ({ p, s: ps.get(p.id)! }))
    .filter((x) => x.s.goals + x.s.assists > 0)
    .sort((a, b) => b.s.goals - a.s.goals || b.s.assists - a.s.assists)
    .slice(0, 5)
  const next = matches.filter((m) => m.status === 'planned').sort((a, b) => a.date.localeCompare(b.date))[0]

  if (players.length === 0) {
    return (
      <Empty
        title="No players yet"
        action={<>
          <Button variant="primary" onClick={() => setOnboarded(false)}>Set up my team</Button>
          <Link to="/squad"><Button>Add players one by one</Button></Link>
        </>}
      >
        Add your squad and the app picks your best team on the board, then learns from your results which shapes and players work.
        <span className="mt-3 block text-sm">
          Just looking? <button type="button" onClick={() => replaceAll({ ...demoData(), onboarded: true })} className="font-semibold text-kit underline-offset-4 hover:underline">Try a sample team</button>
        </span>
      </Empty>
    )
  }

  return (
    <div className="space-y-6">
      {/* Next match: the reason you opened the app */}
      <section className="grid items-center gap-5 rounded-2xl border border-line bg-paper p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_220px]">
        {next ? (
          <>
            <div>
              <h1 className="text-4xl leading-[1.02] sm:text-5xl">
                {next.venue === 'H' ? 'Home to' : 'Away at'} {next.opponent}
              </h1>
              <p className="mt-2 text-muted">
                <span className="font-semibold text-ink">{fmtDate(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>. Playing <span className="font-cond text-lg font-bold text-ink">{next.formationId}</span> with {Object.values(next.lineup).filter(Boolean).length} picked
                {next.bench.length > 0 && `, ${next.bench.length} on the bench`}.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => { setDraft(draftFromMatch(next, slotsOf(next))); navigate('/tactics') }}>
                  Change the team
                </Button>
                <Link to={`/matches/${next.id}`}><Button>Enter the result</Button></Link>
              </div>
            </div>
            <div className="mx-auto w-full max-w-[220px]">
              <Board slots={slotsOf(next)} assignments={next.lineup} players={players} size="sm" scene={next} captainId={next.roles?.captain} />
            </div>
          </>
        ) : (
          <div className="md:col-span-2">
            <h1 className="text-4xl leading-none">No match planned</h1>
            <p className="mt-2 text-muted">
              {best ? <>This week’s players suit <span className="font-cond text-lg font-bold text-ink">{best.formation.name}</span> best. </> : null}
              Pick a team on the board and save it for your next game.
            </p>
            <Link to="/tactics" className="mt-4 inline-block"><Button variant="primary">Pick the team</Button></Link>
          </div>
        )}
      </section>

      {/* Season so far */}
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-2xl">Season so far</h2>
          <Link to="/matches" className="text-sm font-semibold text-kit hover:underline">All matches</Link>
        </div>
        {rec.p === 0 ? (
          <p className="text-muted">No results yet. They’ll show here once you log your first match.</p>
        ) : (
          <div className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
              <Big value={`${rec.w}-${rec.d}-${rec.l}`} label="won, drawn, lost" />
              <Big value={rec.ppg.toFixed(2)} label="points per game" />
              <Big value={`${rec.gf}–${rec.ga}`} label={`goals, ${rec.gf - rec.ga >= 0 ? '+' : ''}${rec.gf - rec.ga} difference`} />
            </div>
            <ol className="mt-5 flex gap-1.5 overflow-x-auto pb-1" aria-label="Recent results, oldest first">
              {recent.map((m) => (
                <li key={m.id}>
                  <Link to={`/matches/${m.id}`} className="flex w-[58px] flex-col items-center gap-1 rounded-lg py-1 hover:bg-chalk" title={`${m.opponent}, ${fmtDate(m.date)}`}>
                    <ResultTile r={resultOf(m)} score={`${m.goalsFor}–${m.goalsAgainst}`} />
                    <span className="w-full truncate text-center text-[11px] text-muted">{m.opponent.split(' ')[0]}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Goals and assists">
          {scorers.length ? (
            <ol className="divide-y divide-line">
              {scorers.map(({ p, s }, i) => (
                <li key={p.id} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="w-5 font-cond font-bold text-muted">{i + 1}</span>
                  <span className="flex-1 truncate font-medium">{p.name}</span>
                  <span className="font-cond text-xl font-bold">{s.goals}</span>
                  <span className="w-14 text-sm text-muted">{s.assists} ast</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-muted">No goals logged yet.</p>}
        </Panel>
        <Panel title="Worth knowing">
          <InsightList items={trends} />
        </Panel>
      </div>
    </div>
  )
}

function Big({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="font-cond text-4xl font-bold leading-none">{value}</div>
      <div className="mt-1 text-sm text-muted">{label}</div>
    </div>
  )
}
