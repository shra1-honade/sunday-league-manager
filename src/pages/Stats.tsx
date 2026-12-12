import { ArrowDown } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Empty } from '../components/ui'
import { formationRecords, opponentRecords, playerStats, type PlayerStats, type Record_ } from '../lib/stats'
import { seasonMinutes } from '../lib/minutes'
import { useStore } from '../store'

const th = 'px-3 py-2 text-left text-sm font-semibold text-muted first:pl-4 sm:first:pl-5'
const td = 'px-3 py-2.5 first:pl-4 sm:first:pl-5'

function RecordTable({ rows, label, best }: { rows: [string, Record_][]; label: string; best?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px]">
        <thead className="border-b border-line">
          <tr><th className={th}>{label}</th><th className={th}>P</th><th className={th}>W</th><th className={th}>D</th><th className={th}>L</th><th className={th}>Goals</th><th className={th}>Pts/game</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(([k, r]) => (
            <tr key={k}>
              <td className={`${td} font-semibold`}>{k}{k === best && <span className="ml-2 rounded bg-kit-wash px-1.5 py-0.5 text-xs font-semibold text-kit-deep">Best</span>}</td>
              <td className={td}>{r.p}</td><td className={td}>{r.w}</td><td className={td}>{r.d}</td><td className={td}>{r.l}</td>
              <td className={td}>{r.gf}–{r.ga}</td>
              <td className={td}>
                <span className="flex items-center gap-2">
                  <span className="w-9 font-cond text-lg font-bold">{r.ppg.toFixed(2)}</span>
                  <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-chalk sm:block"><span className="block h-full rounded-full bg-kit" style={{ width: `${(r.ppg / 3) * 100}%` }} /></span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function GameTime({ g }: { g?: { minutes: number; share: number | null; unknown: number } }) {
  if (!g || g.share == null) return <span className="text-muted">–</span>
  const pct = Math.round(g.share * 100)
  return (
    <span className="flex items-center gap-2 whitespace-nowrap" title={g.unknown ? `${g.unknown} sub appearances without a minute logged` : undefined}>
      <span className="w-10 font-cond text-lg font-bold">{pct}%</span>
      <span className="h-1.5 w-12 overflow-hidden rounded-full bg-chalk"><span className={`block h-full rounded-full ${pct < 40 ? 'bg-bib' : 'bg-kit'}`} style={{ width: `${pct}%` }} /></span>
      <span className="text-sm text-muted">{g.minutes}′{g.unknown ? '+' : ''}</span>
    </span>
  )
}

type SortKey = 'apps' | 'goals' | 'assists' | 'avgRating' | 'ppg' | 'mins'

export default function Stats() {
  const { players, matches } = useStore()
  const [sort, setSort] = useState<SortKey>('apps')
  const fRec = useMemo(() => [...formationRecords(matches).entries()].sort((a, b) => b[1].ppg - a[1].ppg), [matches])
  const oRec = useMemo(() => [...opponentRecords(matches).entries()].sort((a, b) => b[1].p - a[1].p), [matches])
  const pStats = useMemo(() => playerStats(players, matches), [players, matches])
  const gTime = useMemo(() => seasonMinutes(players, matches), [players, matches])

  if (!matches.some((m) => m.status === 'played')) {
    return <Empty title="No stats yet">Stats build up as you log results: records by formation and opponent, and every player’s numbers.</Empty>
  }

  const val = (s: PlayerStats, k: SortKey) => (k === 'mins' ? (gTime.get(s.playerId)?.share ?? -1) : k === 'ppg' ? (s.record.p ? s.record.ppg : -1) : (s[k] ?? -1))
  const rows = players.map((p) => ({ p, s: pStats.get(p.id)! })).filter((x) => x.s.apps > 0).sort((a, b) => val(b.s, sort) - val(a.s, sort))
  const bestShape = fRec.find(([, r]) => r.p >= 3)?.[0]

  const H = ({ k, children }: { k: SortKey; children: string }) => (
    <th className={th} aria-sort={sort === k ? 'descending' : 'none'}>
      <button className={`inline-flex min-h-8 items-center gap-1 ${sort === k ? 'text-kit' : 'hover:text-ink'}`} onClick={() => setSort(k)}>
        {children}{sort === k && <ArrowDown size={14} />}
      </button>
    </th>
  )

  return (
    <div className="space-y-6">
      <h1 className="text-3xl leading-none">Stats</h1>

      <section className="overflow-hidden rounded-2xl border border-line bg-paper">
        <h2 className="px-4 pb-1 pt-4 text-xl sm:px-5">Players</h2>
        <p className="px-4 pb-2 text-sm text-muted sm:px-5">Tap a column to sort. Game time is minutes played out of the minutes of games they were in the squad for. Ratings are your 1 to 10 match ratings.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px]">
            <thead className="border-y border-line bg-chalk/60">
              <tr>
                <th className={th}>Player</th><H k="apps">Apps</H><H k="mins">Game time</H><H k="goals">Goals</H><H k="assists">Assists</H>
                <H k="avgRating">Rating</H><th className={th}>Last 5</th><th className={th}>Played at</th><H k="ppg">Pts/game when starting</H>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ p, s }) => (
                <tr key={p.id}>
                  <td className={`${td} whitespace-nowrap font-semibold`}><span className="mr-2 inline-block w-6 text-right font-cond text-muted">{p.number}</span>{p.name}</td>
                  <td className={td}>{s.apps}<span className="text-sm text-muted"> ({s.starts})</span></td>
                  <td className={td}><GameTime g={gTime.get(p.id)} /></td>
                  <td className={`${td} font-cond text-lg font-bold`}>{s.goals}</td>
                  <td className={td}>{s.assists}</td>
                  <td className={`${td} font-cond text-lg font-bold`}>{s.avgRating?.toFixed(1) ?? '–'}</td>
                  <td className={td}>
                    <span className="flex h-6 items-end gap-0.5" aria-label={`Last ratings: ${s.recentRatings.join(', ') || 'none'}`}>
                      {s.recentRatings.map((r, i) => <span key={i} className={`w-2 rounded-sm ${r >= 8 ? 'bg-win' : r >= 6 ? 'bg-kit/70' : 'bg-bib'}`} style={{ height: `${r * 10}%` }} />)}
                    </span>
                  </td>
                  <td className={`${td} text-sm text-muted`}>
                    {Object.entries(s.byPosition).sort((a, b) => b[1]!.apps - a[1]!.apps).map(([pos, l]) => `${pos} ${l!.apps}`).join(', ')}
                  </td>
                  <td className={td}>{s.record.p ? s.record.ppg.toFixed(2) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section className="overflow-hidden rounded-2xl border border-line bg-paper">
          <h2 className="px-4 pb-2 pt-4 text-xl sm:px-5">By formation</h2>
          <RecordTable rows={fRec} label="Shape" best={bestShape} />
        </section>
        <section className="overflow-hidden rounded-2xl border border-line bg-paper">
          <h2 className="px-4 pb-2 pt-4 text-xl sm:px-5">Against each opponent</h2>
          <RecordTable rows={oRec} label="Opponent" />
        </section>
      </div>
    </div>
  )
}
