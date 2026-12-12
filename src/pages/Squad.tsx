import { useMemo, useState } from 'react'
import { confirmDialog } from '../components/Confirm'
import { Button, Card, Empty } from '../components/ui'
import { POSITION_LABEL } from '../lib/positions'
import { playerStats } from '../lib/stats'
import { uid, useStore } from '../store'
import { POSITIONS, type Player } from '../types'

const blank = (): Player => ({ id: uid(), name: '', positions: [], rating: 6, foot: 'R', active: true })

function PlayerForm({ initial, onSave, onCancel }: { initial: Player; onSave: (p: Player) => void; onCancel: () => void }) {
  const [p, setP] = useState(initial)
  const togglePos = (pos: Player['positions'][number]) =>
    setP({ ...p, positions: p.positions.includes(pos) ? p.positions.filter((x) => x !== pos) : [...p.positions, pos] })

  return (
    <form
      className="space-y-3 rounded-lg bg-slate-800/50 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (p.name.trim()) onSave({ ...p, name: p.name.trim() })
      }}
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="col-span-2 flex flex-col gap-1">
          <label>Name</label>
          <input autoFocus value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} required />
        </div>
        <div className="flex flex-col gap-1">
          <label>Shirt #</label>
          <input type="number" min={1} max={99} value={p.number ?? ''} onChange={(e) => setP({ ...p, number: e.target.value ? Number(e.target.value) : undefined })} />
        </div>
        <div className="flex flex-col gap-1">
          <label>Ability (1–10)</label>
          <input type="number" min={1} max={10} value={p.rating} onChange={(e) => setP({ ...p, rating: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
        </div>
        <div className="flex flex-col gap-1">
          <label>Foot</label>
          <select value={p.foot} onChange={(e) => setP({ ...p, foot: e.target.value as Player['foot'] })}>
            <option value="R">Right</option>
            <option value="L">Left</option>
            <option value="B">Both</option>
          </select>
        </div>
      </div>
      <div>
        <label>Positions — tap in order of preference (first = natural position)</label>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {POSITIONS.map((pos) => {
            const idx = p.positions.indexOf(pos)
            return (
              <button
                key={pos}
                type="button"
                title={POSITION_LABEL[pos]}
                onClick={() => togglePos(pos)}
                className={`relative rounded-md border px-2.5 py-1 text-xs font-semibold ${idx >= 0 ? 'border-emerald-500 bg-emerald-700 text-white' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
              >
                {pos}
                {idx >= 0 && <sup className="ml-0.5 text-[9px]">{idx + 1}</sup>}
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label>Notes</label>
        <input value={p.notes ?? ''} placeholder="e.g. works shifts, can't do early kick-offs" onChange={(e) => setP({ ...p, notes: e.target.value })} />
      </div>
      <div className="flex items-center gap-2">
        <input id="active" type="checkbox" checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} />
        <label htmlFor="active" className="!text-sm !text-slate-300">Active in squad</label>
        <div className="ml-auto flex gap-2">
          <Button type="button" onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary">Save</Button>
        </div>
      </div>
    </form>
  )
}

export default function Squad() {
  const { players, matches, upsertPlayer, removePlayer } = useStore()
  const [editing, setEditing] = useState<Player | null>(null)
  const stats = useMemo(() => playerStats(players, matches), [players, matches])
  const sorted = players.slice().sort((a, b) => Number(b.active) - Number(a.active) || (a.number ?? 99) - (b.number ?? 99))

  return (
    <Card title={`Squad · ${players.filter((p) => p.active).length} active`} action={<Button variant="primary" onClick={() => setEditing(blank())}>+ Add player</Button>}>
      {editing && !players.some((p) => p.id === editing.id) && (
        <div className="mb-4">
          <PlayerForm initial={editing} onCancel={() => setEditing(null)} onSave={(p) => { upsertPlayer(p); setEditing(null) }} />
        </div>
      )}
      {players.length === 0 && !editing ? (
        <Empty>No players yet. Add your squad with their positions; the assistant uses these to build lineups.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-400">
              <tr>
                <th className="py-1">#</th><th>Name</th><th>Positions</th><th>Ability</th>
                <th>Apps</th><th>G</th><th>A</th><th>Avg</th><th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {sorted.map((p) => {
                const s = stats.get(p.id)
                if (editing?.id === p.id) {
                  return (
                    <tr key={p.id}><td colSpan={9} className="py-2">
                      <PlayerForm initial={p} onCancel={() => setEditing(null)} onSave={(np) => { upsertPlayer(np); setEditing(null) }} />
                    </td></tr>
                  )
                }
                return (
                  <tr key={p.id} className={p.active ? '' : 'opacity-50'}>
                    <td className="py-2 text-slate-500">{p.number}</td>
                    <td className="font-medium">{p.name}{p.notes && <div className="text-xs font-normal text-slate-500">{p.notes}</div>}</td>
                    <td className="text-xs">
                      {p.positions.map((pos, i) => (
                        <span key={pos} className={`mr-1 rounded px-1.5 py-0.5 ${i === 0 ? 'bg-emerald-800' : 'bg-slate-800'}`}>{pos}</span>
                      ))}
                    </td>
                    <td className="tabular-nums">{p.rating}</td>
                    <td className="tabular-nums">{s?.apps ?? 0}</td>
                    <td className="tabular-nums">{s?.goals ?? 0}</td>
                    <td className="tabular-nums">{s?.assists ?? 0}</td>
                    <td className="tabular-nums">{s?.avgRating?.toFixed(1) ?? '–'}</td>
                    <td className="whitespace-nowrap text-right">
                      <Button className="!px-2 !py-1 text-xs" onClick={() => setEditing(p)}>Edit</Button>{' '}
                      <Button variant="danger" className="!px-2 !py-1 text-xs" onClick={() => confirmDialog(`Remove ${p.name}? Their match history will show as "Removed player". Tip: untick "Active" instead to keep their stats.`, { ok: 'Remove', danger: true }).then((ok) => ok && removePlayer(p.id))}>✕</Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
