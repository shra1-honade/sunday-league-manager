import { Maximize2, Minimize2, MoveUpRight, Pencil, Trash2, Type, Undo2, X } from 'lucide-react'
import { Popover, menuItem } from './Sheet'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { ARROW_COLOR, ARROW_COLOR_NAME, DASH, arrowAt, arrowGeometry, simplifyStroke, strokeLength } from '../lib/arrows'
import { formationsFor, inferPosition } from '../lib/formations'
import { playerFit } from '../lib/positions'
import { uid } from '../store'
import type { Arrow, ArrowColor, ArrowKind, Assignments, BoardPoint, Format, Label, Marker, Player, Scene, Slot } from '../types'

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

function Magnet({ player, px = 44, ghost = false, captain = false }: { player?: Player; px?: number; ghost?: boolean; captain?: boolean }) {
  return (
    <span
      style={{ width: px, height: px, fontSize: Math.round(px * 0.42) }}
      className={`relative flex items-center justify-center rounded-full font-cond font-bold leading-none text-white
        ${player ? 'magnet' : 'border-2 border-dashed border-white/80 bg-white/10'}
        ${ghost ? 'scale-110 shadow-[0_10px_22px_rgba(0,0,0,.35)]' : ''}`}
    >
      {player ? (player.number ?? surname(player.name).slice(0, 2)) : null}
      {captain && (
        <span aria-hidden="true" style={{ width: px * 0.42, height: px * 0.42, fontSize: px * 0.27, right: -px * 0.08, top: -px * 0.08 }}
          className="absolute flex items-center justify-center rounded-full border border-ink/30 bg-sun font-cond font-bold text-ink shadow">C</span>
      )}
    </span>
  )
}

function OppMagnet({ n, px }: { n: number; px: number }) {
  return (
    <span style={{ width: px, height: px, fontSize: Math.round(px * 0.44) }} className="magnet-opp flex items-center justify-center rounded-full font-cond font-bold leading-none text-white">
      {n}
    </span>
  )
}

function Ball({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 20 20" aria-hidden="true" style={{ filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.35))' }}>
      <circle cx="10" cy="10" r="9.2" fill="#fff" stroke="#13201a" strokeWidth=".9" />
      <path d="M10 6.2l3.3 2.4-1.3 3.9H8l-1.3-3.9z" fill="#13201a" />
      <path d="M10 6.2V1.2M13.3 8.6l4.6-1.6M12 12.5l2.9 4M8 12.5l-2.9 4M6.7 8.6L2.1 7" stroke="#13201a" strokeWidth=".8" fill="none" />
    </svg>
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

type Item = 'opp' | 'ball' | 'label'
type Drag =
  | { kind: 'slot'; slotId: string; playerId: string | null; x: number; y: number; moved: boolean; sx: number; sy: number }
  | { kind: 'bench'; playerId: string; x: number; y: number; moved: boolean; sx: number; sy: number }
  | { kind: 'item'; item: Item; id: string; x: number; y: number; moved: boolean; sx: number; sy: number }

type Sel = { kind: 'slot' | 'bench'; id: string } | null
type Mode = 'move' | 'draw' | 'text'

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
  /** Arrows, opposition, ball and notes. */
  scene?: Scene
  /** Pass to let the user draw and place things on the board. */
  onSceneChange?: (scene: Scene) => void
  /** Player wearing the armband. */
  captainId?: string
  /** Shown above the board, e.g. phase tabs. */
  header?: ReactNode
}

const clamp = (v: number, lo = 3, hi = 97) => Math.min(hi, Math.max(lo, v))
const EMPTY_SCENE: Scene = {}

export function Board({ slots, assignments, players, bench, onChange, onNotice, size = 'md', maxPlayers = 11, scene = EMPTY_SCENE, onSceneChange, captainId, header }: BoardProps) {
  const editable = !!onChange
  const canDraw = !!onSceneChange
  const arrows = scene.arrows ?? []
  const opponents = scene.opponents ?? []
  const labels = scene.labels ?? []
  const ball = scene.ball ?? null
  const setScene = (patch: Partial<Scene>) => onSceneChange?.({ ...scene, ...patch })

  const pitch = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('move')
  const [pen, setPen] = useState<{ kind: ArrowKind; color: ArrowColor }>({ kind: 'run', color: 'yellow' })
  const strokeRef = useRef<BoardPoint[] | null>(null)
  const [stroke, setStroke] = useState<BoardPoint[] | null>(null)
  const [editing, setEditing] = useState<Label | null>(null)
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
  const oppMag = Math.round(mag * 0.78)
  const labelPx = Math.max(11.5, Math.min(15, width * 0.031))

  useEffect(() => {
    if (!full) return
    const onEsc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setFull(false) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onEsc)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onEsc) }
  }, [full])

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

  // ---- opposition, ball, notes ----
  function addOpponent() {
    if (opponents.length >= maxPlayers) return onNotice?.(`They already have ${maxPlayers} on the board.`)
    const n = Math.max(0, ...opponents.map((o) => o.n)) + 1
    const spot = { x: 30 + ((n * 17) % 40), y: 62 + ((n * 7) % 14) }
    setScene({ opponents: [...opponents, { id: uid().slice(0, 8), n, ...spot }] })
  }
  function theirShape(id: string) {
    const f = formationsFor(maxPlayers as Format).find((x) => x.id === id)
    if (!f) return
    // they attack downwards: mirror the formation into their half
    // nudge any that would sit on top of one of ours goal-side, the way a marker stands
    const r = pitch.current?.getBoundingClientRect()
    const aspect = r ? r.height / r.width : 105 / 68
    const clash = (x: number, y: number) => slots.find((s) => Math.hypot(s.x - x, (s.y - y) * aspect) < 12)
    const opp: Marker[] = f.slots.map((s, i) => {
      const x = 100 - s.x
      let y = 100 - s.y
      for (let tries = 0, c = clash(x, y); c && tries < 3; tries++, c = clash(x, y)) y = clamp(c.y + 13 / aspect + 1)
      return { id: uid().slice(0, 8), n: i + 1, x, y }
    })
    setScene({ opponents: opp })
  }
  function moveItem(item: Item, id: string, p: BoardPoint | null) {
    if (item === 'ball') return setScene({ ball: p ? { x: clamp(p.x, 1, 99), y: clamp(p.y, 1, 99) } : null })
    if (item === 'opp') {
      return setScene({ opponents: p ? opponents.map((o) => (o.id === id ? { ...o, x: clamp(p.x), y: clamp(p.y) } : o)) : opponents.filter((o) => o.id !== id) })
    }
    setScene({ labels: p ? labels.map((l) => (l.id === id ? { ...l, x: clamp(p.x, 6, 94), y: clamp(p.y) } : l)) : labels.filter((l) => l.id !== id) })
  }
  function saveLabel(l: Label) {
    const text = l.text.trim().slice(0, 40)
    const exists = labels.some((x) => x.id === l.id)
    if (!text) setScene({ labels: labels.filter((x) => x.id !== l.id) })
    else setScene({ labels: exists ? labels.map((x) => (x.id === l.id ? { ...l, text } : x)) : [...labels, { ...l, text }] })
    setEditing(null)
  }

  // ---- pointer dragging ----
  function start(e: RPointerEvent, d: Drag) {
    if (!editable && d.kind !== 'item') return
    if (e.button > 0) return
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
    if (d.kind === 'item') {
      if (!d.moved) return
      const at = toBoard(e.clientX, e.clientY)
      return moveItem(d.item, d.id, at ? { x: at.x, y: at.y } : null)
    }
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
  const itemHandlers = (item: Item, id: string) => canDraw && mode === 'move' ? {
    onPointerDown: (e: RPointerEvent) => start(e, { kind: 'item', item, id, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false }),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: () => { setDrag(null); autoScroll(false) },
  } : {}

  // ---- drawing arrows / placing notes ----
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
    if (!pts || mode !== 'draw') return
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
    if (!pts || !onSceneChange) return
    if (mode === 'text') {
      const r = pitch.current!.getBoundingClientRect()
      const p = pts[0]
      const hit = labels.find((l) => Math.hypot(((l.x - p.x) / 100) * r.width, ((l.y - p.y) / 100) * r.height) < 26)
      setEditing(hit ?? { id: uid().slice(0, 8), x: clamp(p.x, 6, 94), y: clamp(p.y), text: '' })
      return
    }
    if (strokeLength(pts) < 5) {
      const hit = arrowAt(arrows, pts[0])
      if (hit) setScene({ arrows: arrows.filter((a) => a.id !== hit.id) })
      else onNotice?.('Drag across the pitch to draw. Tap an arrow to rub it out.')
      return
    }
    setScene({ arrows: [...arrows, { id: uid().slice(0, 8), kind: pen.kind, color: pen.color, points: simplifyStroke(pts) }] })
  }
  const live: Arrow | null = mode === 'draw' && stroke && stroke.length > 1 ? { id: 'live', kind: pen.kind, color: pen.color, points: stroke } : null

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
    const keys: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (keys[e.key]) {
      e.preventDefault()
      moveSlot(slot.id, slot.x + keys[e.key][0], slot.y + keys[e.key][1])
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && assignments[slot.id]) {
      e.preventDefault()
      benchSlot(slot.id)
    }
  }

  const ghostPlayer = drag && drag.kind !== 'item' ? byId.get(drag.kind === 'slot' ? drag.playerId ?? '' : drag.playerId) : undefined
  const selSlot = sel?.kind === 'slot' ? slots.find((s) => s.id === sel.id) : undefined
  const draggingItem = (item: Item, id: string) => drag?.kind === 'item' && drag.item === item && drag.id === id && drag.moved

  const toolBtn = (on: boolean) =>
    `inline-flex min-h-10 items-center gap-1.5 rounded-[8px] px-2 text-sm font-semibold transition-colors sm:px-3 ${on ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(19,32,26,.15)]' : 'text-muted hover:text-ink'}`
  const chip = 'inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-line bg-paper px-2.5 text-sm font-semibold text-ink hover:border-ink/30 disabled:opacity-40'
  const quiet = 'inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2 text-sm font-semibold text-kit hover:bg-kit-wash disabled:opacity-40 sm:px-2.5'

  const toolbar = editable && size === 'md' && (
    <div className="mb-2 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {canDraw && (
          <div role="radiogroup" aria-label="Board tool" className="inline-flex rounded-[10px] bg-chalk p-1">
            <button type="button" role="radio" aria-label="Move players" aria-checked={mode === 'move'} onClick={() => setMode('move')} className={toolBtn(mode === 'move')}>
              <MoveUpRight size={16} className="rotate-45" /> Move
            </button>
            <button type="button" role="radio" aria-label="Draw arrows" aria-checked={mode === 'draw'} onClick={() => { setMode('draw'); setSel(null) }} className={toolBtn(mode === 'draw')}>
              <Pencil size={16} /> Draw
            </button>
            <button type="button" role="radio" aria-label="Add notes" aria-checked={mode === 'text'} onClick={() => { setMode('text'); setSel(null); onNotice?.('Tap the pitch to add a note, like “Press here”. Tap a note to change it.') }} className={toolBtn(mode === 'text')}>
              <Type size={16} /> Text
            </button>
          </div>
        )}
        {canDraw && mode === 'move' && (
          <Popover label="Opposition and ball" className={chip} button={<>
            <span className="magnet-opp size-4 rounded-full" aria-hidden />
            <span className={full ? 'hidden' : 'sm:hidden'}>Them</span><span className="hidden sm:inline">Opposition</span>
            {opponents.length > 0 && <span className="min-w-5 rounded-full bg-loss/10 px-1.5 text-center text-xs tabular-nums text-loss">{opponents.length}</span>}
          </>}>
            {(close) => (
              <>
                <button type="button" className={menuItem} onClick={addOpponent}>
                  <span className="magnet-opp size-5 rounded-full" aria-hidden /> Add opponent
                </button>
                <button type="button" className={menuItem} aria-pressed={!!ball} onClick={() => { setScene({ ball: ball ? null : { x: 50, y: 50 } }); close() }}>
                  <Ball px={20} /> {ball ? 'Remove ball' : 'Add ball'}
                </button>
                <p className="px-2.5 pb-1 pt-2 text-sm font-semibold text-muted">Place their whole team</p>
                <div className="grid grid-cols-3 gap-1 px-1 pb-1">
                  {formationsFor(maxPlayers as Format).map((f) => (
                    <button key={f.id} type="button" onClick={() => { theirShape(f.id); close() }}
                      className="min-h-10 rounded-lg border border-line text-sm font-semibold tabular-nums hover:border-ink/30">{f.id}</button>
                  ))}
                </div>
                {opponents.length > 0 && (
                  <button type="button" className={`${menuItem} !text-loss`} onClick={() => { setScene({ opponents: [] }); close() }}>
                    <X size={18} /> Clear opponents
                  </button>
                )}
                <p className="px-2.5 pb-1 pt-1 text-xs text-muted">Drag a red magnet or the ball off the pitch to remove it.</p>
              </>
            )}
          </Popover>
        )}
        <button type="button" onClick={() => setFull(!full)} aria-pressed={full} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? undefined : 'Full screen'}
          className={`ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-[10px] text-sm ${full ? 'px-2.5 sm:px-3' : 'w-10 justify-center'} font-semibold ${full ? 'bg-kit text-white hover:bg-kit-deep' : 'border border-line bg-paper text-ink hover:border-ink/30'}`}>
          {full ? <Minimize2 size={16} /> : <Maximize2 size={16} />}{full && <span>Done</span>}
        </button>
      </div>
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
          <button type="button" disabled={arrows.length === 0} onClick={() => setScene({ arrows: arrows.slice(0, -1) })} aria-label="Undo last arrow" className={quiet}>
            <Undo2 size={18} /><span className="hidden sm:inline">Undo</span>
          </button>
          <button type="button" disabled={arrows.length === 0} onClick={() => setScene({ arrows: [] })} aria-label="Clear arrows" className={quiet}>
            <Trash2 size={18} /><span className="hidden sm:inline">Clear arrows</span>
          </button>
        </div>
      )}
    </div>
  )

  const at = (x: number, y: number) => ({ left: `${x}%`, top: `${100 - y}%` })

  return (
    <div ref={root} className={`select-none ${full ? 'fixed inset-0 z-50 overflow-y-auto bg-chalk px-3 pb-6 pt-[max(10px,env(safe-area-inset-top))] lg:flex lg:items-start lg:justify-center lg:gap-5' : ''}`}
      role={full ? 'dialog' : undefined} aria-label={full ? 'Board, full screen' : undefined}>
      <div className={`mx-auto ${full ? 'lg:mx-0 lg:shrink-0' : size === 'md' ? 'board-col' : 'max-w-[480px]'}`}
        style={full ? { width: `min(100%, max(340px, calc((100dvh - ${(header ? 96 : 0) + (canDraw ? 112 : 64)}px) * 68 / 105)))`, maxWidth: 'none' } : undefined}>
      <div className={full ? '' : 'px-2 sm:px-0'}>
        {header}
        {toolbar}
      </div>
      <div className="board-frame w-full">
        <div ref={pitch} className="relative aspect-[68/105] w-full overflow-hidden rounded-[6px]">
          <PitchArt />
          <ArrowLayer arrows={arrows} live={live} />
          {labels.map((l) => (
            <span key={l.id} {...itemHandlers('label', l.id)} style={{ ...at(l.x, l.y), fontSize: labelPx * 1.05, touchAction: 'none' }}
              className={`absolute z-[1] max-w-[45%] -translate-x-1/2 -translate-y-1/2 rounded-md bg-white/92 px-2 py-0.5 text-center font-semibold leading-tight text-ink shadow-[0_2px_6px_rgba(0,0,0,.25)]
                ${canDraw && mode === 'move' ? 'cursor-grab' : ''} ${draggingItem('label', l.id) ? 'opacity-25' : ''}`}>
              {l.text}
            </span>
          ))}
          {opponents.map((o) => (
            <span key={o.id} {...itemHandlers('opp', o.id)} style={{ ...at(o.x, o.y), touchAction: 'none' }}
              aria-label={`Opponent ${o.n}`}
              className={`absolute z-[2] -translate-x-1/2 -translate-y-1/2 ${canDraw && mode === 'move' ? 'cursor-grab' : ''} ${draggingItem('opp', o.id) ? 'opacity-25' : ''}`}>
              <OppMagnet n={o.n} px={size === 'sm' ? mag * 0.85 : oppMag} />
            </span>
          ))}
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
                style={{ ...at(slot.x, slot.y), touchAction: 'none' }}
                className={`group absolute z-[3] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-full outline-none disabled:cursor-default
                  ${editable ? 'cursor-grab active:cursor-grabbing' : ''} ${dragging ? 'opacity-25' : ''}`}
                aria-label={player ? `${player.name}${player.id === captainId ? ' (captain)' : ''}, ${slot.pos}, fit ${Math.round(fit! * 100)} percent` : `Empty ${slot.pos}`}
                aria-pressed={editable ? selected : undefined}
              >
                <span className={`rounded-full transition-shadow duration-150 group-focus-visible:ring-4 group-focus-visible:ring-white ${selected ? 'ring-4 ring-sun' : ''}`}>
                  <Magnet player={player} px={mag} captain={!!player && player.id === captainId} />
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
          {ball && (
            <span {...itemHandlers('ball', 'ball')} aria-label="Ball" style={{ ...at(ball.x, ball.y), touchAction: 'none' }}
              className={`absolute z-[4] -translate-x-1/2 -translate-y-1/2 ${canDraw && mode === 'move' ? 'cursor-grab' : ''} ${draggingItem('ball', 'ball') ? 'opacity-25' : ''}`}>
              <Ball px={Math.round(mag * (size === 'sm' ? 0.55 : 0.45))} />
            </span>
          )}
          {mode !== 'move' && canDraw && (
            <div
              className={`absolute inset-0 z-10 ${mode === 'text' ? 'cursor-text' : 'cursor-crosshair'}`}
              style={{ touchAction: 'none' }}
              aria-label={mode === 'text' ? 'Tap to add a note' : 'Drawing area: drag to draw an arrow, tap an arrow to rub it out'}
              onPointerDown={drawStart}
              onPointerMove={drawMove}
              onPointerUp={drawEnd}
              onPointerCancel={() => { strokeRef.current = null; setStroke(null) }}
            />
          )}
          {editing && (
            <form
              onSubmit={(e) => { e.preventDefault(); saveLabel(editing) }}
              style={{ left: `${Math.min(Math.max(editing.x, 30), 70)}%`, top: `${Math.min(100 - editing.y, 88)}%` }}
              className="absolute z-20 flex w-[min(260px,90%)] -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-xl bg-paper p-1.5 shadow-[0_8px_24px_rgba(0,0,0,.35)]"
            >
              <input autoFocus aria-label="Note text" maxLength={40} value={editing.text} placeholder="Press here"
                onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null) }}
                className="!min-h-10 flex-1 !px-2 text-[15px]" />
              {labels.some((l) => l.id === editing.id) && (
                <button type="button" aria-label="Delete note" onClick={() => saveLabel({ ...editing, text: '' })} className="grid size-10 place-items-center rounded-lg text-loss hover:bg-loss/5"><Trash2 size={18} /></button>
              )}
              <button type="submit" className="min-h-10 rounded-lg bg-kit px-3 text-sm font-semibold text-white">Done</button>
            </form>
          )}
        </div>
      </div>
      </div>

      {bench && (
        <div className={`mx-auto mt-3 ${full ? 'max-w-[680px] lg:mx-0 lg:mt-14 lg:w-[320px] lg:shrink-0' : 'board-col'}`}>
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
                  <Magnet player={p} px={38} captain={p.id === captainId} />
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
        <div className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-1/2" style={{ left: drag.x, top: drag.y }}>
          {drag.kind !== 'item' ? <Magnet player={ghostPlayer} px={mag} ghost />
            : drag.item === 'opp' ? <OppMagnet n={opponents.find((o) => o.id === drag.id)?.n ?? 0} px={oppMag} />
            : drag.item === 'ball' ? <Ball px={Math.round(mag * 0.45)} />
            : <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-ink shadow-lg" style={{ fontSize: labelPx * 1.05 }}>{labels.find((l) => l.id === drag.id)?.text}</span>}
        </div>
      )}
    </div>
  )
}
