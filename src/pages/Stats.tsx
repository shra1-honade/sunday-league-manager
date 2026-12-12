import { useMemo, useState } from 'react'
import { Card, Empty } from '../components/ui'
import { formationRecords, opponentRecords, playerStats, type PlayerStats, type Record_ } from '../lib/stats'
import { useStore } from '../store'

function RecordTable({ rows, label }: { rows: [string, Record_][]; label: string }) {
  return (
    <table className="w-full text-sm tabular-nums">
      <thead className="text-left text-xs text-slate-400">
        <tr><th className="py-1">{label}</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>PPG</th></tr>
      </thead>
      <tbody className="divide-y divide-slate-800">
        {rows.map(([k, r]) => (
          <tr key={k}>
            <td className="py-1.5 font-medium">{k}</td>
            <td>{r.p}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td><td>{r.gf}</td><td>{r.ga}</td>
            <td className="font-semibold">{r.ppg.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

type SortKey = 'apps' | 'goals' | 'assists' | 'avgRating' | 'ppg'

export default function Stats() {
  const { players, matches } = useStore()
  const [sort, setSort] = useState<SortKey>('apps')
  const fRec = useMemo(() => [...formationRecords(matches).entries()].sort((a, b) => b[1].ppg - a[1].ppg), [matches])
  const oRec = useMemo(() => [...opponentRecords(matches).entries()].sort((a, b) => b[1].p - a[1].p), [matches])
  const pStats = useMemo(() => playerStats(players, matches), [players, matches])

  if (!matches.some((m) => m.status === 'played')) return <Empty>Log some results to see stats.</Empty>

  const val = (s: PlayerStats, k: SortKey) => (k === 'ppg' ? (s.record.p ? s.record.ppg : -1) : (s[k] ?? -1))
  const rows = players
    .map((p) => ({ p, s: pStats.get(p.id)! }))
    .filter((x) => x.s.apps > 0)
    .sort((a, b) => val(b.s, sort) - val(a.s, sort))

  const H = ({ k, children }: { k: SortKey; children: string }) => (
    <th>
      <button className={`hover:text-slate-200 ${sort === k ? 'text-emerald-400' : ''}`} onClick={() => setSort(k)}>{children}</button>
    </th>
  )

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="By formation"><RecordTable rows={fRec} label="Shape" /></Card>
      <Card title="Head to head"><RecordTable rows={oRec} label="Opponent" /></Card>
      <Card title="Players" className="lg:col-span-2">
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-xs text-slate-400">
              <tr>
                <th className="py-1">Player</th>
                <H k="apps">Apps</H><th>Starts</th><H k="goals">Goals</H><H k="assists">Assists</H>
                <H k="avgRating">Avg rating</H><th>Last 5</th><th>Main pos</th><th>Positions played</th>
                <H k="ppg">PPG when starting</H>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map(({ p, s }) => (
                <tr key={p.id}>
                  <td className="py-1.5 font-medium">{p.name}</td>
                  <td>{s.apps}</td><td>{s.starts}</td><td>{s.goals}</td><td>{s.assists}</td>
                  <td>{s.avgRating?.toFixed(1) ?? '–'}</td>
                  <td className="text-xs text-slate-400">{s.recentRatings.join(' ') || '–'}</td>
                  <td>{s.mostPlayed ?? '–'}</td>
                  <td className="text-xs text-slate-400">
                    {Object.entries(s.byPosition).map(([pos, l]) => `${pos}×${l!.apps}${l!.rated ? ` (${(l!.ratingSum / l!.rated).toFixed(1)})` : ''}`).join(', ')}
                  </td>
                  <td>{s.record.p ? s.record.ppg.toFixed(2) : '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
