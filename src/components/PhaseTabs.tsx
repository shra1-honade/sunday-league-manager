import { Check, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { PHASE_HINT, PHASE_NAME } from '../lib/phases'
import type { Phase, PhaseKind } from '../types'
import { confirmDialog } from './Confirm'

const KINDS: PhaseKind[] = ['attack', 'defend', 'corner-for', 'corner-against', 'free-kick', 'kick-off', 'custom']

/** Tabs above the board: the line-up plus extra boards for phases and set pieces. */
export function PhaseTabs({ phases, active, onSelect, onAdd, onRename, onDelete, onReset }: {
  phases: Phase[]
  active: string | null
  onSelect: (id: string | null) => void
  onAdd?: (kind: PhaseKind) => void
  onRename?: (id: string, name: string) => void
  onDelete?: (id: string) => void
  onReset?: (id: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const current = phases.find((p) => p.id === active)
  const tab = (on: boolean) =>
    `min-h-10 shrink-0 rounded-full border px-3.5 text-sm font-semibold transition-colors ${on ? 'border-ink bg-ink text-white' : 'border-line bg-paper text-ink hover:border-ink/30'}`
  if (!onAdd && phases.length === 0) return null

  return (
    <div className="mb-2">
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="flex w-max gap-1.5" role="tablist" aria-label="Boards">
          <button type="button" role="tab" aria-selected={!current} onClick={() => onSelect(null)} className={tab(!current)}>Line-up</button>
          {phases.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={p.id === active} onClick={() => onSelect(p.id)} className={tab(p.id === active)}>{p.name}</button>
          ))}
          {onAdd && (
            <button type="button" onClick={() => setAdding(!adding)} aria-expanded={adding}
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-dashed border-kit/50 px-3 text-sm font-semibold text-kit hover:bg-kit-wash">
              <Plus size={16} /> Add board
            </button>
          )}
        </div>
      </div>

      {adding && onAdd && (
        <div className="mt-1 grid gap-1 rounded-xl border border-line bg-paper p-2 sm:grid-cols-2">
          {KINDS.map((k) => (
            <button key={k} type="button" onClick={() => { onAdd(k); setAdding(false) }} className="rounded-lg px-3 py-2 text-left hover:bg-chalk">
              <span className="block font-semibold">{PHASE_NAME[k]}</span>
              <span className="block text-sm text-muted">{PHASE_HINT[k]}</span>
            </button>
          ))}
        </div>
      )}

      {current && onRename && (
        <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1">
          {renaming === current.id ? (
            <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); const v = (new FormData(e.currentTarget).get('name') as string).trim(); if (v) onRename(current.id, v.slice(0, 30)); setRenaming(null) }}>
              <input name="name" autoFocus defaultValue={current.name} aria-label="Board name" className="!min-h-9 !w-44 !py-1 text-sm" />
              <button type="submit" aria-label="Save name" className="grid size-9 place-items-center rounded-lg text-kit hover:bg-kit-wash"><Check size={18} /></button>
            </form>
          ) : (
            <span className="mr-1 hidden text-sm text-muted sm:inline">Players move only on this board. Who plays stays the same.</span>
          )}
          {renaming !== current.id && (
            <button type="button" onClick={() => setRenaming(current.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-kit hover:bg-kit-wash"><Pencil size={15} /> Rename</button>
          )}
          {onReset && (
            <button type="button" onClick={() => onReset(current.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-kit hover:bg-kit-wash"><RotateCcw size={15} /> Reset positions</button>
          )}
          {onDelete && (
            <button type="button" onClick={() => confirmDialog(`Delete the “${current.name}” board?`, { ok: 'Delete board', danger: true }).then((ok) => { if (ok) onDelete(current.id) })}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-loss hover:bg-loss/5"><Trash2 size={15} /> Delete</button>
          )}
        </div>
      )}
    </div>
  )
}
