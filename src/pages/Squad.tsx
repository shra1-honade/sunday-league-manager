import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { confirmDialog } from '../components/Confirm'
import { Button, Empty, Field, Segmented } from '../components/ui'
import { POSITION_LABEL } from '../lib/positions'
import { playerStats } from '../lib/stats'
import { uid, useStore } from '../store'
import { POSITIONS, type Player } from '../types'

const blank = (): Player => ({ id: uid(), name: '', positions: [], rating: 6, foot: 'R', active: true })

function PlayerForm({ initial, onSave, onCancel, onRemove }: { initial: Player; onSave: (p: Player) => void; onCancel: () => void; onRemove?: () => void }) {
  const [p, setP] = useState(initial)
  const togglePos = (pos: Player['positions'][number]) =>
    setP({ ...p, positions: p.positions.includes(pos) ? p.positions.filter((x) => x !== pos) : [...p.positions, pos] })

  return (
    <form
      className="space-y-4 bg-chalk/70 px-4 py-4 sm:px-5"
      onSubmit={(e) => { e.preventDefault(); if (p.name.trim()) onSave({ ...p, name: p.name.trim() }) }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-3 sm:grid-cols-[minmax(0,1fr)_88px_120px]">
        <Field label="Name" htmlFor={`n-${p.id}`}><input id={`n-${p.id}`} autoFocus value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} required /></Field>
        <Field label="Shirt" htmlFor={`s-${p.id}`}><input id={`s-${p.id}`} type="number" inputMode="numeric" min={1} max={99} value={p.number ?? ''} onChange={(e) => setP({ ...p, number: e.target.value ? Number(e.target.value) : undefined })} /></Field>
        <Field label="Ability, 1 to 10" htmlFor={`a-${p.id}`} className="col-span-2 sm:col-span-1">
          <input id={`a-${p.id}`} type="number" inputMode="numeric" min={1} max={10} value={p.rating} onChange={(e) => setP({ ...p, rating: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
        </Field>
      </div>
      <div>
        <label>Positions, best first</label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {POSITIONS.map((pos) => {
            const idx = p.positions.indexOf(pos)
            return (
              <button key={pos} type="button" title={POSITION_LABEL[pos]} aria-pressed={idx >= 0} onClick={() => togglePos(pos)}
                className={`flex min-h-10 items-center gap-1 rounded-full border px-3 font-cond text-base font-bold transition-colors duration-150 ${idx >= 0 ? 'border-kit bg-kit text-white' : 'border-line bg-paper text-ink hover:border-ink/30'}`}>
                {pos}{idx >= 0 && <span className="rounded-full bg-white/25 px-1.5 text-xs">{idx + 1}</span>}
              </button>
            )
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Segmented label="Stronger foot" value={p.foot} options={[['R', 'Right'], ['L', 'Left'], ['B', 'Both']]} onChange={(foot) => setP({ ...p, foot })} />
        <label className="flex min-h-11 items-center gap-2 text-[15px] text-ink">
          <input type="checkbox" checked={p.active} onChange={(e) => setP({ ...p, active: e.target.checked })} /> Playing this season
        </label>
      </div>
      <Field label="Notes" htmlFor={`x-${p.id}`}><input id={`x-${p.id}`} value={p.notes ?? ''} placeholder="Works some Sundays, can’t do early kick-offs…" onChange={(e) => setP({ ...p, notes: e.target.value })} /></Field>
      <div className="flex items-center gap-2">
        {onRemove && <Button type="button" variant="quiet" className="!text-loss hover:!bg-loss/5" onClick={onRemove}><Trash2 size={16} /> Remove</Button>}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="quiet" onClick={onCancel}>Cancel</Button>
          <Button type="submit" variant="primary">Save player</Button>
        </div>
      </div>
    </form>
  )
}

export default function Squad() {
  const { players, matches, upsertPlayer, removePlayer } = useStore()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Player | null>(null)
  const stats = useMemo(() => playerStats(players, matches), [players, matches])
  const sorted = players.slice().sort((a, b) => Number(b.active) - Number(a.active) || (a.number ?? 99) - (b.number ?? 99))
  const activeCount = players.filter((p) => p.active).length

  const remove = (p: Player) =>
    confirmDialog(`Remove ${p.name}? Their old match stats will show as “Former player”. To keep their stats, untick “Playing this season” instead.`, { ok: 'Remove player', danger: true })
      .then((ok) => { if (ok) { removePlayer(p.id); setEditing(null) } })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl leading-none">Squad</h1>
          <p className="mt-1.5 text-muted">{activeCount} playing this season{players.length > activeCount && `, ${players.length - activeCount} not`}</p>
        </div>
        <Button variant="primary" onClick={() => { setDraft(blank()); setEditing(null) }}><Plus size={18} /> Add player</Button>
      </div>

      {players.length === 0 && !draft ? (
        <Empty title="Add your first player" action={<Button variant="primary" onClick={() => setDraft(blank())}>Add player</Button>}>
          Give each player their positions in order of preference. The board uses them to suggest who plays where.
        </Empty>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-paper">
          {draft && (
            <div className="border-b border-line">
              <PlayerForm initial={draft} onCancel={() => setDraft(null)} onSave={(p) => { upsertPlayer(p); setDraft(null) }} />
            </div>
          )}
          <ul className="divide-y divide-line">
            {sorted.map((p) => {
              const s = stats.get(p.id)
              const open = editing === p.id
              return (
                <li key={p.id}>
                  <button type="button" aria-expanded={open} onClick={() => setEditing(open ? null : p.id)}
                    className={`flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-chalk sm:px-5 ${p.active ? '' : 'opacity-55'}`}>
                    <span className="w-8 text-right font-cond text-2xl font-bold text-kit">{p.number ?? ''}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.name}</span>
                      <span className="block truncate text-sm text-muted">
                        {p.positions.join(', ') || 'No position set'}
                        {!p.active && ', not playing this season'}
                        {p.notes && p.active && ` — ${p.notes}`}
                      </span>
                    </span>
                    <span className="hidden text-right text-sm text-muted sm:block">
                      <span className="font-cond text-lg font-bold text-ink">{s?.apps ?? 0}</span> {(s?.apps ?? 0) === 1 ? 'app' : 'apps'}
                      <span className="ml-3 font-cond text-lg font-bold text-ink">{s?.goals ?? 0}</span> {(s?.goals ?? 0) === 1 ? 'goal' : 'goals'}
                      <span className="ml-3 font-cond text-lg font-bold text-ink">{s?.avgRating?.toFixed(1) ?? '–'}</span> avg
                    </span>
                    <ChevronDown size={18} className={`text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && <PlayerForm initial={p} onCancel={() => setEditing(null)} onSave={(np) => { upsertPlayer(np); setEditing(null) }} onRemove={() => remove(p)} />}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
