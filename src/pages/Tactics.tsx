import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pitch } from '../components/Pitch'
import { Button, Card, Empty, fitColor } from '../components/ui'
import { FORMATIONS, getFormation } from '../lib/formations'
import { autoPick, evaluate, reshape, suggestFormations } from '../lib/lineup'
import { playerFit } from '../lib/positions'
import { playerStats } from '../lib/stats'
import { useStore } from '../store'
import type { Assignments } from '../types'

type Sel = { kind: 'slot' | 'player'; id: string } | null

export default function Tactics() {
  const { players, matches, draft, setDraft, saveDraftAsMatch } = useStore()
  const navigate = useNavigate()
  const [sel, setSel] = useState<Sel>(null)
  const [showSave, setShowSave] = useState(false)
  const [info, setInfo] = useState({ date: new Date().toLocaleDateString('en-CA'), opponent: '', venue: 'H' as 'H' | 'A' })

  const formation = getFormation(draft.formationId)
  const stats = useMemo(() => playerStats(players, matches), [players, matches])
  const active = players.filter((p) => p.active)
  const available = active.filter((p) => !draft.unavailable.includes(p.id))
  const suggestions = useMemo(() => suggestFormations(available, players, matches), [available, players, matches])
  const assigned = new Set(Object.values(draft.assignments).filter(Boolean) as string[])
  const { strength, avgFit } = evaluate(formation, draft.assignments, players, stats)
  const filled = formation.slots.filter((s) => draft.assignments[s.id]).length

  const setAssign = (a: Assignments) => setDraft({ assignments: a })

  function slotOf(playerId: string): string | undefined {
    return formation.slots.find((s) => draft.assignments[s.id] === playerId)?.id
  }

  function place(playerId: string, slotId: string) {
    const a = { ...draft.assignments }
    const from = slotOf(playerId)
    const occupant = a[slotId] ?? null
    a[slotId] = playerId
    if (from && from !== slotId) a[from] = occupant
    setAssign(a)
  }

  function clickSlot(slotId: string) {
    if (sel?.kind === 'player') {
      place(sel.id, slotId)
      setSel(null)
    } else if (sel?.kind === 'slot' && sel.id !== slotId) {
      const a = { ...draft.assignments }
      ;[a[sel.id], a[slotId]] = [a[slotId] ?? null, a[sel.id] ?? null]
      setAssign(a)
      setSel(null)
    } else {
      setSel(sel?.id === slotId ? null : { kind: 'slot', id: slotId })
    }
  }

  function clickPlayer(playerId: string) {
    if (sel?.kind === 'slot') {
      place(playerId, sel.id)
      setSel(null)
    } else {
      setSel(sel?.id === playerId ? null : { kind: 'player', id: playerId })
    }
  }

  function toggleAvailable(id: string) {
    const unavailable = draft.unavailable.includes(id)
      ? draft.unavailable.filter((x) => x !== id)
      : [...draft.unavailable, id]
    const assignments = Object.fromEntries(
      Object.entries(draft.assignments).map(([k, v]) => [k, unavailable.includes(v ?? '') ? null : v]),
    )
    setDraft({ unavailable, assignments })
  }

  function changeFormation(id: string) {
    const to = getFormation(id)
    const hasXI = Object.values(draft.assignments).some(Boolean)
    const r = hasXI ? reshape(to, draft.assignments, available, stats) : { assignments: {} }
    setDraft({ formationId: id, assignments: r.assignments })
    setSel(null)
  }

  function save() {
    const id = saveDraftAsMatch({ ...info, opponent: info.opponent.trim() || 'TBC' })
    navigate(`/matches/${id}`)
  }

  if (players.length === 0) {
    return <Empty>Add players on the Squad page (or load demo data in Settings) to start building a team.</Empty>
  }

  const selSlot = sel?.kind === 'slot' ? formation.slots.find((s) => s.id === sel.id) : undefined

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-4">
        <Card
          title="Team sheet"
          action={
            <select value={formation.id} onChange={(e) => changeFormation(e.target.value)}>
              {FORMATIONS.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          }
        >
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="rounded bg-slate-800 px-2 py-1">{filled}/11 picked</span>
            <span className="rounded bg-slate-800 px-2 py-1">Fit {Math.round(avgFit * 100)}%</span>
            <span className="rounded bg-slate-800 px-2 py-1">Strength {Math.round(strength * 100)}</span>
            <span className="ml-auto">
              {sel ? 'Now tap a slot or player to place / swap' : 'Tap a slot, then a player (or two slots to swap)'}
            </span>
          </div>
          <Pitch
            formation={formation}
            assignments={draft.assignments}
            players={players}
            selectedSlot={sel?.kind === 'slot' ? sel.id : null}
            onSlotClick={clickSlot}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setAssign(autoPick(formation, available, stats).assignments)}>
              Auto-pick best XI
            </Button>
            <Button
              onClick={() => setAssign(autoPick(formation, available, stats, draft.assignments).assignments)}
              disabled={filled === 11}
            >
              Fill gaps
            </Button>
            {selSlot && draft.assignments[selSlot.id] && (
              <Button onClick={() => { setAssign({ ...draft.assignments, [selSlot.id]: null }); setSel(null) }}>
                Remove from {selSlot.pos}
              </Button>
            )}
            <Button onClick={() => { setAssign({}); setSel(null) }}>Clear</Button>
            <Button variant="primary" className="ml-auto" onClick={() => setShowSave((s) => !s)} disabled={filled === 0}>
              Save as match…
            </Button>
          </div>
          {showSave && (
            <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-800/50 p-3 sm:grid-cols-4">
              <div className="flex flex-col gap-1">
                <label>Date</label>
                <input type="date" value={info.date} onChange={(e) => setInfo({ ...info, date: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1">
                <label>Opponent</label>
                <input value={info.opponent} placeholder="Red Lion FC" onChange={(e) => setInfo({ ...info, opponent: e.target.value })} />
              </div>
              <div className="flex flex-col gap-1">
                <label>Venue</label>
                <select value={info.venue} onChange={(e) => setInfo({ ...info, venue: e.target.value as 'H' | 'A' })}>
                  <option value="H">Home</option>
                  <option value="A">Away</option>
                </select>
              </div>
              <div className="flex items-end">
                <Button variant="primary" className="w-full" onClick={save}>Save</Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-4">
        <Card title="Assistant: best formations">
          <p className="mb-3 text-xs text-slate-400">
            Ranked by how well your available players fit each shape, plus your past results in it.
          </p>
          <ol className="space-y-2">
            {suggestions.slice(0, 4).map((s, i) => (
              <li key={s.formation.id} className={`rounded-lg border p-3 ${s.formation.id === formation.id ? 'border-emerald-600' : 'border-slate-800'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{i + 1}. {s.formation.name}</span>
                  <Button
                    className="!px-2 !py-1 text-xs"
                    onClick={() => setDraft({ formationId: s.formation.id, assignments: s.pick.assignments })}
                  >
                    Use this
                  </Button>
                </div>
                <ul className="mt-1 space-y-0.5 text-xs text-slate-400">
                  {s.reasons.map((r) => <li key={r}>{r}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        </Card>

        <Card title={`Squad · ${available.length} available`}>
          {selSlot && <p className="mb-2 text-xs text-yellow-300">Picking for {selSlot.pos}: fit shown next to each player</p>}
          <ul className="divide-y divide-slate-800">
            {active
              .slice()
              .sort((a, b) => Number(assigned.has(a.id)) - Number(assigned.has(b.id)) || a.name.localeCompare(b.name))
              .map((p) => {
                const out = draft.unavailable.includes(p.id)
                const inSlot = slotOf(p.id)
                const fit = selSlot ? playerFit(p, selSlot.pos) : null
                return (
                  <li key={p.id} className="flex items-center gap-2 py-1.5">
                    <input type="checkbox" checked={!out} onChange={() => toggleAvailable(p.id)} title="Available" />
                    <button
                      type="button"
                      disabled={out}
                      onClick={() => clickPlayer(p.id)}
                      className={`flex flex-1 items-center gap-2 rounded px-2 py-1 text-left text-sm disabled:line-through disabled:opacity-40
                        ${sel?.kind === 'player' && sel.id === p.id ? 'bg-yellow-300/20 ring-1 ring-yellow-300' : 'hover:bg-slate-800'}`}
                    >
                      <span className="w-6 text-right text-xs text-slate-500">{p.number}</span>
                      <span className="flex-1 truncate">{p.name}</span>
                      <span className="text-xs text-slate-500">{p.positions.join('/')}</span>
                      {inSlot && <span className="rounded bg-emerald-900 px-1.5 text-[10px] text-emerald-300">{formation.slots.find((s) => s.id === inSlot)!.pos}</span>}
                      {fit != null && <span className={`rounded px-1.5 text-[10px] font-bold ${fitColor(fit)}`}>{Math.round(fit * 100)}</span>}
                    </button>
                  </li>
                )
              })}
          </ul>
        </Card>
      </div>
    </div>
  )
}
