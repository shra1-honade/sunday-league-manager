import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { confirmDialog } from '../components/Confirm'
import { Pitch } from '../components/Pitch'
import { Button, Card, Empty, InsightList } from '../components/ui'
import { getFormation } from '../lib/formations'
import { matchInsights } from '../lib/insights'
import { resultOf } from '../lib/stats'
import { useStore } from '../store'
import { POSITIONS, type Match, type PlayerMatchStat, type Position } from '../types'

export default function MatchDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { matches, players, upsertMatch, removeMatch, setDraft } = useStore()
  const match = matches.find((m) => m.id === id)
  const [addId, setAddId] = useState('')

  const insights = useMemo(
    () => (match && match.status === 'played' ? matchInsights(match, players, matches) : []),
    [match, players, matches],
  )

  if (!match) return <Empty>Match not found. <Link className="underline" to="/matches">Back to matches</Link></Empty>

  const formation = getFormation(match.formationId)
  const byId = new Map(players.map((p) => [p.id, p]))
  const update = (patch: Partial<Match>) => upsertMatch({ ...match, ...patch })
  const updateStat = (pid: string, patch: Partial<PlayerMatchStat>) =>
    update({ stats: match.stats.map((s) => (s.playerId === pid ? { ...s, ...patch } : s)) })
  const notInSquad = players.filter((p) => !match.stats.some((s) => s.playerId === p.id))

  const num = (v: string) => Math.max(0, parseInt(v || '0', 10) || 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/matches" className="text-sm text-slate-400 hover:text-slate-200">← Matches</Link>
        <div className="ml-auto flex gap-2">
          <Button onClick={() => { setDraft({ formationId: match.formationId, assignments: { ...match.lineup } }); navigate('/tactics') }}>
            Open lineup in Tactics
          </Button>
          <Button variant="danger" onClick={() => confirmDialog('Delete this match and its stats?', { ok: 'Delete', danger: true }).then((ok) => { if (ok) { removeMatch(match.id); navigate('/matches') } })}>
            Delete
          </Button>
        </div>
      </div>

      <Card title="Result">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <div className="flex flex-col gap-1">
            <label>Date</label>
            <input type="date" value={match.date} onChange={(e) => update({ date: e.target.value })} />
          </div>
          <div className="col-span-2 flex flex-col gap-1">
            <label>Opponent</label>
            <input value={match.opponent} placeholder="Opponent" onChange={(e) => update({ opponent: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <label>Venue</label>
            <select value={match.venue} onChange={(e) => update({ venue: e.target.value as 'H' | 'A' })}>
              <option value="H">Home</option>
              <option value="A">Away</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label>Score (us – them)</label>
            <div className="flex items-center gap-1">
              <input type="number" min={0} className="w-14" value={match.goalsFor} onChange={(e) => update({ goalsFor: num(e.target.value) })} />
              <span>–</span>
              <input type="number" min={0} className="w-14" value={match.goalsAgainst} onChange={(e) => update({ goalsAgainst: num(e.target.value) })} />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label>Status</label>
            <select value={match.status} onChange={(e) => update({ status: e.target.value as Match['status'] })}>
              <option value="planned">Planned</option>
              <option value="played">Played</option>
            </select>
          </div>
        </div>
        {match.status === 'played' && (
          <p className="mt-3 text-lg font-bold">
            {resultOf(match) === 'W' ? 'Win' : resultOf(match) === 'D' ? 'Draw' : 'Defeat'} {match.goalsFor}–{match.goalsAgainst}
            <span className="ml-2 text-sm font-normal text-slate-400">in {formation.name}</span>
          </p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card title="Player stats">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-400">
                <tr>
                  <th className="py-1">Player</th>
                  <th>Played</th>
                  <th>Pos</th>
                  <th>G</th>
                  <th>A</th>
                  <th>Rating</th>
                  <th title="Yellow / Red">Cards</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {match.stats.map((s) => {
                  const p = byId.get(s.playerId)
                  const played = s.started || s.pos !== null
                  return (
                    <tr key={s.playerId} className={played ? '' : 'opacity-50'}>
                      <td className="py-1.5 pr-2">
                        <span className="font-medium">{p?.name ?? 'Removed player'}</span>
                        {!s.started && <span className="ml-1 text-[10px] text-slate-500">SUB</span>}
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={played}
                          disabled={s.started}
                          onChange={(e) => updateStat(s.playerId, { pos: e.target.checked ? (p?.positions[0] ?? 'CM') : null })}
                          title={s.started ? 'Started' : 'Came on'}
                        />
                      </td>
                      <td>
                        <select
                          value={s.pos ?? ''}
                          disabled={!played}
                          onChange={(e) => updateStat(s.playerId, { pos: (e.target.value || null) as Position | null })}
                          className="!px-1"
                        >
                          {!played && <option value="">–</option>}
                          {POSITIONS.map((pos) => <option key={pos}>{pos}</option>)}
                        </select>
                      </td>
                      <td><input type="number" min={0} className="w-12 !px-1" disabled={!played} value={s.goals} onChange={(e) => updateStat(s.playerId, { goals: num(e.target.value) })} /></td>
                      <td><input type="number" min={0} className="w-12 !px-1" disabled={!played} value={s.assists} onChange={(e) => updateStat(s.playerId, { assists: num(e.target.value) })} /></td>
                      <td>
                        <select
                          value={s.rating ?? ''}
                          disabled={!played}
                          onChange={(e) => updateStat(s.playerId, { rating: e.target.value ? Number(e.target.value) : undefined })}
                          className="!px-1"
                        >
                          <option value="">–</option>
                          {Array.from({ length: 10 }, (_, i) => i + 1).map((r) => <option key={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="whitespace-nowrap">
                        <input type="checkbox" className="!accent-yellow-400" checked={!!s.yellow} disabled={!played} onChange={(e) => updateStat(s.playerId, { yellow: e.target.checked })} />{' '}
                        <input type="checkbox" className="!accent-red-500" checked={!!s.red} disabled={!played} onChange={(e) => updateStat(s.playerId, { red: e.target.checked })} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {notInSquad.length > 0 && (
            <div className="mt-3 flex gap-2">
              <select value={addId} onChange={(e) => setAddId(e.target.value)}>
                <option value="">Add a late arrival…</option>
                {notInSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Button
                disabled={!addId}
                onClick={() => {
                  update({ stats: [...match.stats, { playerId: addId, pos: null, started: false, goals: 0, assists: 0 }] })
                  setAddId('')
                }}
              >
                Add
              </Button>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="Lineup">
            <Pitch formation={formation} assignments={match.lineup} players={players} />
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Manager's review">
          <div className="space-y-3">
            {([
              ['whatWorked', 'What worked'],
              ['toImprove', 'What to improve'],
              ['notes', 'Other notes (pitch, ref, weather…)'],
            ] as const).map(([key, label]) => (
              <div key={key} className="flex flex-col gap-1">
                <label>{label}</label>
                <textarea rows={2} value={match[key]} onChange={(e) => update({ [key]: e.target.value })} />
              </div>
            ))}
          </div>
        </Card>
        <Card title="Assistant: match review">
          {match.status === 'played' ? (
            <InsightList items={insights} />
          ) : (
            <p className="text-sm text-slate-400">Set the status to Played and enter the score to get a review.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
