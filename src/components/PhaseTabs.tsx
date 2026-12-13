import { Check, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { PHASE_HINT, PHASE_NAME } from '../lib/phases'
import type { Phase, PhaseKind } from '../types'
import { confirmDialog } from './Confirm'
import { Popover, Sheet, menuItem } from './Sheet'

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
  const [renaming, setRenaming] = useState(false)
  const current = phases.find((p) => p.id === active)
  const tab = (on: boolean) =>
    `min-h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold ${on ? 'bg-ink text-white' : 'text-muted hover:bg-chalk hover:text-ink'}`
  if (!onAdd && phases.length === 0) return null

  return (
    <div className="mb-2 flex items-center gap-1">
      <div className="-my-1 min-w-0 flex-1 overflow-x-auto py-1">
        <div className="flex w-max items-center gap-1" role="tablist" aria-label="Boards">
          <button type="button" role="tab" aria-selected={!current} onClick={() => onSelect(null)} className={tab(!current)}>Line-up</button>
          {phases.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={p.id === active} onClick={() => onSelect(p.id)} className={tab(p.id === active)}>{p.name}</button>
          ))}
          {onAdd && (
            <button type="button" onClick={() => setAdding(true)} aria-label="Add a board for a set piece or phase"
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold text-kit hover:bg-kit-wash">
              <Plus size={16} /> {phases.length ? 'Add' : 'Set pieces'}
            </button>
          )}
        </div>
      </div>

      {current && onRename && (
        renaming ? (
          <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); const v = (new FormData(e.currentTarget).get('name') as string).trim(); if (v) onRename(current.id, v.slice(0, 30)); setRenaming(false) }}>
            <input name="name" autoFocus defaultValue={current.name} aria-label="Board name" className="!min-h-9 !w-36 !py-1 text-sm" />
            <button type="submit" aria-label="Save name" className="grid size-9 place-items-center rounded-lg text-kit hover:bg-kit-wash"><Check size={18} /></button>
          </form>
        ) : (
          <Popover label={`${current.name} options`} align="right" button={<MoreHorizontal size={20} />}
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-chalk hover:text-ink">
            {(close) => (
              <>
                <p className="px-2.5 pb-1 pt-1.5 text-sm text-muted">Players move only on this board. Who plays stays the same.</p>
                <button type="button" className={menuItem} onClick={() => { close(); setRenaming(true) }}><Pencil size={17} /> Rename</button>
                {onReset && <button type="button" className={menuItem} onClick={() => { close(); onReset(current.id) }}><RotateCcw size={17} /> Reset positions</button>}
                {onDelete && (
                  <button type="button" className={`${menuItem} !text-loss`}
                    onClick={() => { close(); confirmDialog(`Delete the “${current.name}” board?`, { ok: 'Delete board', danger: true }).then((ok) => { if (ok) onDelete(current.id) }) }}>
                    <Trash2 size={17} /> Delete board
                  </button>
                )}
              </>
            )}
          </Popover>
        )
      )}

      {onAdd && (
        <Sheet open={adding} onClose={() => setAdding(false)} title="Add a board">
          <p className="-mt-1 mb-3 text-sm text-muted">Same players, set up for a moment in the game. Each board keeps its own arrows and notes.</p>
          <div className="grid gap-1 sm:grid-cols-2">
            {KINDS.map((k) => (
              <button key={k} type="button" onClick={() => { onAdd(k); setAdding(false) }} className="rounded-xl px-3 py-2.5 text-left hover:bg-chalk">
                <span className="block font-semibold">{PHASE_NAME[k]}</span>
                <span className="block text-sm text-muted">{PHASE_HINT[k]}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  )
}
