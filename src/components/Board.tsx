import { Maximize2, Minimize2, MoveUpRight, Pencil, Trash2, Undo2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import { ARROW_COLOR, ARROW_COLOR_NAME, DASH, arrowAt, arrowGeometry, simplifyStroke, strokeLength } from '../lib/arrows'
import { inferPosition } from '../lib/formations'
import { playerFit } from '../lib/positions'
import { uid } from '../store'
import type { Arrow, ArrowColor, ArrowKind, Assignments, BoardPoint, Player, Slot } from '../types'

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

function Magnet({ player, px = 44, ghost = false }: { player?: Player; px?: number; ghost?: boolean }) {
  return (
    <span
      style={{ width: px, height: px, fontSize: Math.round(px * 0.42) }}
      className={`relative flex items-center justify-center rounded-full font-cond font-bold leading-none text-white
        ${player ? 'magnet' : 'border-2 border-dashed border-white/80 bg-white/10'}
        ${ghost ? 'scale-110 shadow-[0_10px_22px_rgba(0,0,0,.35)]' : ''}`}
    >
      {player ? (player.number ?? surname(player.name).slice(0, 2)) : null}
    </span>
  )
}

/** Drawn runs and passes, in pitch units under the magnets. */
export function ArrowLayer({ arrows, live }: { arrows: Arrow[]; live?: Arrow | null }) {
  const all = live ? [...arrows, live] : arrows
  if (all.length === 0) return null
  return (
    <svg viewBox="0 0 68 105" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {all.map((a) => {
        const g = arrowGeometry(a.points)
        const c = ARROW_COLOR[a.color]
        return (
          <g key={a.id} strokeLinecap="round" strokeLinejoin="round">
            <path d={g.line} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth="1.15" strokeDasharray={DASH[a.kind].join(' ') || undefined} />
            <path d={g.line} fill="none" stroke={c} strokeWidth=".62" strokeDasharray={DASH[a.kind].join(' ') || undefined} />
            <path d={g.head} fill={c} stroke="rgba(0,0,0,.28)" strokeWidth=".25" />
          </g>
        )
      })}
    </svg>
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
  /** Runs and passes drawn on the board. */
  arrows?: Arrow[]
  /** Pass to let the user draw arrows. */
  onArrowsChange?: (arrows: Arrow[]) => void
}

type Mode = 'move' | 'draw'

const clamp = (v: number, lo = 3, hi = 97) => Math.min(hi, Math.max(lo, v))

export function Board({ slots, assignments, players, bench, onChange, onNotice, size = 'md', maxPlayers = 11, arrows = [], onArrowsChange }: BoardProps) {
  const editable = !!onChange
  const canDraw = !!onArrowsChange
  const pitch = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('move')
  const [pen, setPen] = useState<{ kind: ArrowKind; color: ArrowColor }>({ kind: 'run', color: 'yellow' })
  const strokeRef = useRef<BoardPoint[] | null>(null)
  const [stroke, setStroke] = useState<BoardPoint[] | null>(null)
  const [full, setFull] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  // While dragging near the top or bottom of the screen, scroll so the bench and
  // the far end of the pitch can both be reached on a phone.
  const edgeY = useRef<number | null>(null)
  const scrollTimer = useRef<number | undefined>(undefined)
  function autoScroll(on: boolean) {
    window.clearInterval(scrollTimer.current)
    scrollTimer.current = undefined
    if (!on) return
    scrollTimer.current = window.setInterval(() => {
      const y = edgeY.current
      if (y == null) return
      const h = window.innerHeight
      const band = 70
      const dy = y < band ? -Math.ceil((band - y) / 5) : y > h - band ? Math.ceil((y - (h - band)) / 5) : 0
      if (!dy) return
      if (full && root.current) root.current.scrollBy(0, dy)
      else window.scrollBy(0, dy)
    }, 16)
  }
  useEffect(() => () => window.clearInterval(scrollTimer.current), [])

  // Magnets and labels grow with the board.
  const [width, setWidth] = useState(380)
  useLayoutEffect(() => {
    const el = pitch.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const mag = size === 'sm' ? Math.max(24, Math.min(34, width * 0.085)) : Math.round(Math.max(40, Math.min(62, width * 0.128)))
  const labelPx = Math.max(11.5, Math.min(15, width * 0.031))

  useEffect(() => {
    if (!full) return
    const onEsc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onEsc)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onEsc) }
  }, [full])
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
    let bestD = Math.max(30, mag * 0.7)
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
    edgeY.current = null
    autoScroll(true)
  }
  function move(e: RPointerEvent) {
    const d = dragRef.current
    if (!d) return
    const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5
    if (moved) edgeY.current = e.clientY
    setDrag({ ...d, x: e.clientX, y: e.clientY, moved })
  }
  function end(e: RPointerEvent) {
    const d = dragRef.current
    if (!d) return
    setDrag(null)
    autoScroll(false)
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

  // ---- drawing arrows ----
  function boardPoint(cx: number, cy: number): BoardPoint {
    const r = pitch.current!.getBoundingClientRect()
    return { x: clamp(((cx - r.left) / r.width) * 100, 0, 100), y: clamp(100 - ((cy - r.top) / r.height) * 100, 0, 100) }
  }
  function drawStart(e: RPointerEvent) {
    if (e.button > 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    strokeRef.current = [boardPoint(e.clientX, e.clientY)]
    setStroke(strokeRef.current)
  }
  function drawMove(e: RPointerEvent) {
    const pts = strokeRef.current
    if (!pts) return
    const p = boardPoint(e.clientX, e.clientY)
    const last = pts[pts.length - 1]
    const r = pitch.current!.getBoundingClientRect()
    if (Math.hypot(((p.x - last.x) / 100) * r.width, ((p.y - last.y) / 100) * r.height) < 4) return
    strokeRef.current = [...pts, p]
    setStroke(strokeRef.current)
  }
  function drawEnd() {
    const pts = strokeRef.current
    strokeRef.current = null
    setStroke(null)
    if (!pts || !onArrowsChange) return
    if (strokeLength(pts) < 5) {
      // a tap: rub out the arrow under the finger
      const hit = arrowAt(arrows, pts[0])
      if (hit) onArrowsChange(arrows.filter((a) => a.id !== hit.id))
      else onNotice?.('Drag across the pitch to draw. Tap an arrow to rub it out.')
      return
    }
    onArrowsChange([...arrows, { id: uid().slice(0, 8), kind: pen.kind, color: pen.color, points: simplifyStroke(pts) }])
  }
  const live: Arrow | null = stroke && stroke.length > 1 ? { id: 'live', kind: pen.kind, color: pen.color, points: stroke } : null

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

  const toolBtn = (on: boolean) =>
    `inline-flex min-h-10 items-center gap-1.5 rounded-[8px] px-2 text-sm font-semibold transition-colors sm:px-3 ${on ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(19,32,26,.15)]' : 'text-muted hover:text-ink'}`

  const toolbar = editable && size === 'md' && (
    <div className={`mb-2 flex flex-wrap items-center gap-2 ${full ? 'text-ink' : ''}`}>
      {canDraw && (
        <div role="radiogroup" aria-label="Board tool" className="inline-flex rounded-[10px] bg-chalk p-1">
          <button type="button" role="radio" aria-label="Move players" aria-checked={mode === 'move'} onClick={() => setMode('move')} className={toolBtn(mode === 'move')}>
            <MoveUpRight size={16} className="rotate-45" /> Move<span className="hidden sm:inline"> players</span>
          </button>
          <button type="button" role="radio" aria-label="Draw arrows" aria-checked={mode === 'draw'} onClick={() => { setMode('draw'); setSel(null) }} className={toolBtn(mode === 'draw')}>
            <Pencil size={16} /> Draw<span className="hidden sm:inline"> arrows</span>
          </button>
        </div>
      )}
      <button type="button" onClick={() => setFull(!full)} aria-pressed={full} aria-label={full ? 'Exit full screen' : 'Full screen'}
        className={`ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-3 text-sm font-semibold ${full ? 'bg-kit text-white hover:bg-kit-deep' : 'border border-line bg-paper text-ink hover:border-ink/30'}`}>
        {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}<span className={full ? '' : 'hidden sm:inline'}>{full ? 'Done' : 'Full screen'}</span>
      </button>
      {canDraw && mode === 'draw' && (
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:gap-2">
          <div role="radiogroup" aria-label="Arrow type" className="inline-flex rounded-[10px] bg-chalk p-1">
            {([['run', 'Run'], ['pass', 'Pass']] as [ArrowKind, string][]).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={pen.kind === k} onClick={() => setPen({ ...pen, kind: k })} className={toolBtn(pen.kind === k)}>
                <svg width="18" height="10" viewBox="0 0 22 10" aria-hidden="true"><path d="M1 5h15" stroke="currentColor" strokeWidth="2.2" strokeDasharray={k === 'pass' ? '3.5 2.5' : undefined} /><path d="M15 1l6 4-6 4z" fill="currentColor" /></svg>
                {label}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Arrow colour" className="inline-flex items-center gap-0.5 rounded-[10px] bg-chalk p-1 sm:gap-1">
            {(Object.keys(ARROW_COLOR) as ArrowColor[]).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={pen.color === c} aria-label={ARROW_COLOR_NAME[c]} onClick={() => setPen({ ...pen, color: c })}
                className={`grid size-8 place-items-center rounded-[8px] sm:size-9 ${pen.color === c ? 'bg-paper shadow-[0_1px_2px_rgba(19,32,26,.15)]' : ''}`}>
                <span className="size-[18px] rounded-full border border-ink/25 sm:size-5" style={{ background: ARROW_COLOR[c] }} />
              </button>
            ))}
          </div>
          <button type="button" disabled={arrows.length === 0} onClick={() => onArrowsChange!(arrows.slice(0, -1))} aria-label="Undo last arrow"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2 text-sm font-semibold text-kit hover:bg-kit-wash disabled:opacity-40 sm:px-2.5">
            <Undo2 size={18} /><span className="hidden sm:inline">Undo</span>
          </button>
          <button type="button" disabled={arrows.length === 0} onClick={() => onArrowsChange!([])} aria-label="Clear arrows"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2 text-sm font-semibold text-kit hover:bg-kit-wash disabled:opacity-40 sm:px-2.5">
            <Trash2 size={18} /><span className="hidden sm:inline">Clear arrows</span>
          </button>
        </div>
      )}
    </div>
  )

  return (
    <div ref={root} className={`select-none ${full ? 'fixed inset-0 z-50 overflow-y-auto bg-chalk px-3 pb-6 pt-[max(10px,env(safe-area-inset-top))] lg:flex lg:items-start lg:justify-center lg:gap-5' : ''}`}
      role={full ? 'dialog' : undefined} aria-label={full ? 'Board, full screen' : undefined}>
      <div className={`mx-auto ${full ? 'lg:mx-0 lg:shrink-0' : size === 'md' ? 'max-w-[680px] lg:max-w-[min(680px,calc((100dvh-100px)*68/105))]' : 'max-w-[480px]'}`}
        style={full ? { width: `min(100%, max(300px, calc((100dvh - ${mode === 'draw' ? 124 : 76}px) * 68 / 105)))`, maxWidth: 'none' } : undefined}>
      {toolbar}
      <div className="board-frame w-full">
        <div ref={pitch} className="relative aspect-[68/105] w-full overflow-hidden rounded-[6px]">
          <PitchArt />
          <ArrowLayer arrows={arrows} live={live} />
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
                onPointerCancel={() => { setDrag(null); autoScroll(false) }}
                onKeyDown={(e) => onKey(e, slot)}
                onClick={(e) => { if (e.detail === 0) tap({ kind: 'slot', id: slot.id }) }}
                style={{ left: `${slot.x}%`, top: `${100 - slot.y}%`, touchAction: 'none' }}
                className={`group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-full outline-none disabled:cursor-default
                  ${editable ? 'cursor-grab active:cursor-grabbing' : ''} ${dragging ? 'opacity-25' : ''}`}
                aria-label={player ? `${player.name}, ${slot.pos}, fit ${Math.round(fit! * 100)} percent` : `Empty ${slot.pos}`}
                aria-pressed={editable ? selected : undefined}
              >
                <span className={`rounded-full transition-shadow duration-150 group-focus-visible:ring-4 group-focus-visible:ring-white ${selected ? 'ring-4 ring-sun' : ''}`}>
                  <Magnet player={player} px={mag} />
                </span>
                {size === 'md' && (
                  <span style={{ fontSize: labelPx, lineHeight: 1.3 }} className="flex items-center gap-1 whitespace-nowrap rounded-[5px] bg-ink/80 py-[1px] pl-1.5 pr-[3px] font-semibold text-white">
                    {player ? surname(player.name) : 'Empty'}
                    <span style={{ fontSize: labelPx * 0.85 }} className={`rounded-[3px] px-1 font-cond font-bold ${player ? FIT_BADGE(fit!) : 'bg-white/25'}`}>{slot.pos}</span>
                  </span>
                )}
              </button>
            )
          })}
          {mode === 'draw' && canDraw && (
            <div
              className="absolute inset-0 z-10 cursor-crosshair"
              style={{ touchAction: 'none' }}
              aria-label="Drawing area: drag to draw an arrow, tap an arrow to rub it out"
              onPointerDown={drawStart}
              onPointerMove={drawMove}
              onPointerUp={drawEnd}
              onPointerCancel={() => { strokeRef.current = null; setStroke(null) }}
            />
          )}
        </div>
      </div>
      </div>
      {bench && (
        <div className={`mx-auto mt-3 ${full ? 'max-w-[680px] lg:mx-0 lg:mt-14 lg:w-[320px] lg:shrink-0' : 'max-w-[680px]'}`}>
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
                  onPointerCancel={() => { setDrag(null); autoScroll(false) }}
                  onClick={(e) => { if (e.detail === 0) tap({ kind: 'bench', id: p.id }) }}
                  style={{ touchAction: 'none' }}
                  aria-pressed={selected}
                  aria-label={`${p.name}, ${p.positions.join(' or ') || 'no position set'}, on the bench`}
                  className={`flex w-[74px] cursor-grab flex-col items-center gap-1 rounded-lg px-1 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-kit active:cursor-grabbing
                    ${selected ? 'bg-sun/30' : 'hover:bg-chalk'} ${dragging ? 'opacity-25' : ''}`}
                >
                  <Magnet player={p} px={38} />
                  <span className="max-w-full truncate text-[12.5px] font-semibold leading-4 text-ink">{surname(p.name)}</span>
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
          <Magnet player={ghostPlayer} px={mag} ghost />
        </div>
      )}
    </div>
  )
}
