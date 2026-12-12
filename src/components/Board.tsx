import { useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import { inferPosition } from '../lib/formations'
import { playerFit } from '../lib/positions'
import { uid } from '../store'
import type { Assignments, Player, Slot } from '../types'

/** What the pitch looks like: printed grass, white markings, aluminium frame. */
function PitchArt() {
  const l = { fill: 'none', stroke: 'rgba(255,255,255,.82)', strokeWidth: 0.45 }
  return (
    <svg viewBox="0 0 68 105" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="stripes" width="68" height="21" patternUnits="userSpaceOnUse">
          <rect width="68" height="10.5" fill="var(--color-pitch)" />
          <rect y="10.5" width="68" height="10.5" fill="var(--color-pitch-alt)" />
        </pattern>
      </defs>
      <rect width="68" height="105" fill="url(#stripes)" />
      <rect x="2.5" y="2.5" width="63" height="100" {...l} />
      <line x1="2.5" y1="52.5" x2="65.5" y2="52.5" {...l} />
      <circle cx="34" cy="52.5" r="8" {...l} />
      <circle cx="34" cy="52.5" r=".5" fill="rgba(255,255,255,.85)" />
      {/* opponent end (top) */}
      <rect x="14" y="2.5" width="40" height="15" {...l} />
      <rect x="25" y="2.5" width="18" height="5.2" {...l} />
      <path d="M27.4 17.5 A8 8 0 0 0 40.6 17.5" {...l} />
      {/* our end (bottom) */}
      <rect x="14" y="87.5" width="40" height="15" {...l} />
      <rect x="25" y="97.3" width="18" height="5.2" {...l} />
      <path d="M27.4 87.5 A8 8 0 0 1 40.6 87.5" {...l} />
    </svg>
  )
}

const FIT_BADGE = (fit: number) =>
  fit >= 0.85 ? 'bg-fit-good text-white' : fit >= 0.65 ? 'bg-fit-ok text-ink' : 'bg-fit-poor text-white'

const surname = (name: string) => {
  const parts = name.trim().split(/\s+/)
  return parts.length > 1 ? parts[parts.length - 1] : name
}

function Magnet({ player, size = 'md', ghost = false }: { player?: Player; size?: 'sm' | 'md'; ghost?: boolean }) {
  const d = size === 'sm' ? 'h-7 w-7 text-[13px]' : 'h-11 w-11 text-lg'
  return (
    <span
      className={`relative flex ${d} items-center justify-center rounded-full font-cond font-bold leading-none text-white
        ${player ? 'magnet' : 'border-2 border-dashed border-white/80 bg-white/10'}
        ${ghost ? 'scale-110 shadow-[0_10px_22px_rgba(0,0,0,.35)]' : ''}`}
    >
      {player ? (player.number ?? surname(player.name).slice(0, 2)) : null}
    </span>
  )
}

type Drag =
  | { kind: 'slot'; slotId: string; playerId: string | null; x: number; y: number; moved: boolean; sx: number; sy: number }
  | { kind: 'bench'; playerId: string; x: number; y: number; moved: boolean; sx: number; sy: number }

type Sel = { kind: 'slot' | 'bench'; id: string } | null

export interface BoardProps {
  slots: Slot[]
  assignments: Assignments
  players: Player[]
  /** Players available but not on the pitch, shown in the tray. Omit for a read-only board. */
  bench?: Player[]
  onChange?: (slots: Slot[], assignments: Assignments) => void
  onNotice?: (msg: string) => void
  size?: 'sm' | 'md'
  /** Players per side (7, 9 or 11). */
  maxPlayers?: number
}

const clamp = (v: number, lo = 3, hi = 97) => Math.min(hi, Math.max(lo, v))

export function Board({ slots, assignments, players, bench, onChange, onNotice, size = 'md', maxPlayers = 11 }: BoardProps) {
  const editable = !!onChange
  const pitch = useRef<HTMLDivElement>(null)
  // The live drag lives in a ref so fast pointer events never read a stale value;
  // the state copy only drives rendering (ghost magnet, faded original).
  const dragRef = useRef<Drag | null>(null)
  const [drag, setDragState] = useState<Drag | null>(null)
  const setDrag = (d: Drag | null) => { dragRef.current = d; setDragState(d) }
  const [sel, setSel] = useState<Sel>(null)
  const byId = new Map(players.map((p) => [p.id, p]))

  const commit = (s: Slot[], a: Assignments) => onChange?.(s, a)

  /** Board % for a client point, or null when outside the pitch. */
  function toBoard(cx: number, cy: number) {
    const r = pitch.current!.getBoundingClientRect()
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null
    return { x: ((cx - r.left) / r.width) * 100, y: 100 - ((cy - r.top) / r.height) * 100, r }
  }

  /** Slot under a client point (within a magnet's radius). */
  function slotAt(cx: number, cy: number, except?: string) {
    const r = pitch.current!.getBoundingClientRect()
    let best: Slot | null = null
    let bestD = 30
    for (const s of slots) {
      if (s.id === except) continue
      const px = r.left + (s.x / 100) * r.width
      const py = r.top + ((100 - s.y) / 100) * r.height
      const d = Math.hypot(px - cx, py - cy)
      if (d < bestD) { bestD = d; best = s }
    }
    return best
  }

  // ---- operations (shared by drag, tap and keyboard) ----
  function swapSlots(a: string, b: string) {
    commit(slots, { ...assignments, [a]: assignments[b] ?? null, [b]: assignments[a] ?? null })
  }
  function putOnSlot(playerId: string, slotId: string) {
    const a = { ...assignments }
    const from = slots.find((s) => a[s.id] === playerId)?.id
    const occupant = a[slotId] ?? null
    a[slotId] = playerId
    if (from && from !== slotId) a[from] = occupant
    commit(slots, a)
  }
  function moveSlot(slotId: string, x: number, y: number) {
    commit(
      slots.map((s) => (s.id === slotId ? { ...s, x: clamp(x), y: clamp(y), pos: inferPosition(x, y, s.pos) } : s)),
      assignments,
    )
  }
  function benchSlot(slotId: string) {
    commit(slots, { ...assignments, [slotId]: null })
  }
  function addAt(playerId: string, x: number, y: number) {
    const empty = slots.find((s) => !assignments[s.id])
    if (slots.length < maxPlayers) {
      const slot: Slot = { id: uid().slice(0, 8), pos: inferPosition(x, y), x: clamp(x), y: clamp(y) }
      commit([...slots, slot], { ...assignments, [slot.id]: playerId })
    } else if (empty) {
      commit(
        slots.map((s) => (s.id === empty.id ? { ...s, x: clamp(x), y: clamp(y), pos: inferPosition(x, y) } : s)),
        { ...assignments, [empty.id]: playerId },
      )
    } else {
      onNotice?.(`All ${maxPlayers} are on the board. Drop onto a player to swap them.`)
    }
  }

  // ---- pointer dragging ----
  function start(e: RPointerEvent, d: Drag) {
    if (!editable || e.button > 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag(d)
  }
  function move(e: RPointerEvent) {
    const d = dragRef.current
    if (!d) return
    const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5
    setDrag({ ...d, x: e.clientX, y: e.clientY, moved })
  }
  function end(e: RPointerEvent) {
    const d = dragRef.current
    if (!d) return
    setDrag(null)
    if (!d.moved) return tap(d.kind === 'slot' ? { kind: 'slot', id: d.slotId } : { kind: 'bench', id: d.playerId })
    setSel(null)
    const at = toBoard(e.clientX, e.clientY)
    if (d.kind === 'slot') {
      const target = at && slotAt(e.clientX, e.clientY, d.slotId)
      if (!at) return d.playerId ? benchSlot(d.slotId) : undefined
      if (target) return swapSlots(d.slotId, target.id)
      return moveSlot(d.slotId, at.x, at.y)
    }
    if (!at) return
    const target = slotAt(e.clientX, e.clientY)
    if (target) return putOnSlot(d.playerId, target.id)
    addAt(d.playerId, at.x, at.y)
  }

  // ---- tapping (and keyboard Enter/Space) ----
  function tap(t: NonNullable<Sel>) {
    if (!sel) return setSel(t)
    if (sel.kind === t.kind && sel.id === t.id) return setSel(null)
    if (sel.kind === 'slot' && t.kind === 'slot') swapSlots(sel.id, t.id)
    else if (sel.kind === 'slot' && t.kind === 'bench') putOnSlot(t.id, sel.id)
    else if (sel.kind === 'bench' && t.kind === 'slot') putOnSlot(sel.id, t.id)
    else return setSel(t)
    setSel(null)
  }

  function onKey(e: KeyboardEvent, slot: Slot) {
    const step = e.shiftKey ? 6 : 2
    const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (arrows[e.key]) {
      e.preventDefault()
      moveSlot(slot.id, slot.x + arrows[e.key][0], slot.y + arrows[e.key][1])
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && assignments[slot.id]) {
      e.preventDefault()
      benchSlot(slot.id)
    }
  }

  const ghostPlayer = drag ? byId.get(drag.kind === 'slot' ? drag.playerId ?? '' : drag.playerId) : undefined
  const selSlot = sel?.kind === 'slot' ? slots.find((s) => s.id === sel.id) : undefined

  return (
    <div className="select-none">
      <div className="board-frame mx-auto w-full max-w-[480px]">
        <div ref={pitch} className="relative aspect-[68/105] w-full overflow-hidden rounded-[6px]">
          <PitchArt />
          {slots.map((slot) => {
            const player = byId.get(assignments[slot.id] ?? '')
            const fit = player ? playerFit(player, slot.pos) : null
            const dragging = drag?.kind === 'slot' && drag.slotId === slot.id && drag.moved
            const selected = sel?.kind === 'slot' && sel.id === slot.id
            return (
              <button
                key={slot.id}
                type="button"
                disabled={!editable}
                onPointerDown={(e) => start(e, { kind: 'slot', slotId: slot.id, playerId: assignments[slot.id] ?? null, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false })}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => onKey(e, slot)}
                onClick={(e) => { if (e.detail === 0) tap({ kind: 'slot', id: slot.id }) }}
                style={{ left: `${slot.x}%`, top: `${100 - slot.y}%`, touchAction: 'none' }}
                className={`group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-full outline-none disabled:cursor-default
                  ${editable ? 'cursor-grab active:cursor-grabbing' : ''} ${dragging ? 'opacity-25' : ''}`}
                aria-label={player ? `${player.name}, ${slot.pos}, fit ${Math.round(fit! * 100)} percent` : `Empty ${slot.pos}`}
                aria-pressed={editable ? selected : undefined}
              >
                <span className={`rounded-full transition-shadow duration-150 group-focus-visible:ring-4 group-focus-visible:ring-white ${selected ? 'ring-4 ring-sun' : ''}`}>
                  <Magnet player={player} size={size} />
                </span>
                {size === 'md' && (
                  <span className="flex items-center gap-1 whitespace-nowrap rounded-[5px] bg-ink/80 py-[1px] pl-1.5 pr-[3px] text-[11px] font-semibold leading-4 text-white">
                    {player ? surname(player.name) : 'Empty'}
                    <span className={`rounded-[3px] px-1 font-cond text-[10px] font-bold ${player ? FIT_BADGE(fit!) : 'bg-white/25'}`}>{slot.pos}</span>
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {bench && (
        <div className="mx-auto mt-3 max-w-[480px]">
          <div className="flex flex-wrap gap-x-1 gap-y-2 rounded-xl border border-line bg-paper p-2" aria-label="Bench">
            {bench.length === 0 && <p className="px-2 py-1.5 text-sm text-muted">Everyone available is on the board.</p>}
            {bench.map((p) => {
              const dragging = drag?.kind === 'bench' && drag.playerId === p.id && drag.moved
              const selected = sel?.kind === 'bench' && sel.id === p.id
              const fit = selSlot ? playerFit(p, selSlot.pos) : null
              return (
                <button
                  key={p.id}
                  type="button"
                  onPointerDown={(e) => start(e, { kind: 'bench', playerId: p.id, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false })}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={() => setDrag(null)}
                  onClick={(e) => { if (e.detail === 0) tap({ kind: 'bench', id: p.id }) }}
                  style={{ touchAction: 'none' }}
                  aria-pressed={selected}
                  aria-label={`${p.name}, ${p.positions.join(' or ') || 'no position set'}, on the bench`}
                  className={`flex w-[68px] cursor-grab flex-col items-center gap-1 rounded-lg px-1 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-kit active:cursor-grabbing
                    ${selected ? 'bg-sun/30' : 'hover:bg-chalk'} ${dragging ? 'opacity-25' : ''}`}
                >
                  <Magnet player={p} size="sm" />
                  <span className="max-w-full truncate text-[11px] font-semibold leading-3 text-ink">{surname(p.name)}</span>
                  <span className={`rounded-[3px] px-1 font-cond text-[10px] font-bold leading-[14px] ${fit != null ? FIT_BADGE(fit) : 'text-muted'}`}>
                    {fit != null ? `${Math.round(fit * 100)}%` : p.positions[0] ?? '–'}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {drag?.moved && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2" style={{ left: drag.x, top: drag.y }}>
          <Magnet player={ghostPlayer} ghost />
        </div>
      )}
    </div>
  )
}
