import type { Arrow, ArrowColor, BoardPoint } from '../types'

/** Board % -> pitch units (68 x 105, y down), the space the pitch is drawn in. */
export const toUnits = (p: BoardPoint) => ({ x: p.x * 0.68, y: (100 - p.y) * 1.05 })

export const ARROW_COLOR: Record<ArrowColor, string> = { yellow: '#ffd23f', white: '#ffffff', red: '#ff5a4e' }
export const ARROW_COLOR_NAME: Record<ArrowColor, string> = { yellow: 'Yellow', white: 'White', red: 'Red' }

type U = { x: number; y: number }
const dist = (a: U, b: U) => Math.hypot(a.x - b.x, a.y - b.y)

function segDist(p: U, a: U, b: U) {
  const l = dist(a, b)
  if (l === 0) return dist(p, a)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l)))
  return dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) })
}

function rdp(pts: U[], eps: number): U[] {
  if (pts.length < 3) return pts
  let idx = 0
  let max = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i], pts[0], pts[pts.length - 1])
    if (d > max) { max = d; idx = i }
  }
  if (max <= eps) return [pts[0], pts[pts.length - 1]]
  return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)]
}

/** Length of a drawn stroke in pitch units. */
export function strokeLength(points: BoardPoint[]): number {
  const u = points.map(toUnits)
  let l = 0
  for (let i = 1; i < u.length; i++) l += dist(u[i - 1], u[i])
  return l
}

/**
 * Tidy a freehand stroke: nearly straight strokes become a straight arrow,
 * curved ones keep just enough points to hold their shape.
 */
export function simplifyStroke(points: BoardPoint[]): BoardPoint[] {
  if (points.length < 2) return points
  const u = points.map(toUnits)
  const kept = new Set(rdp(u, 1.1))
  const out = points.filter((_, i) => kept.has(u[i]))
  const r = (n: number) => Math.round(n * 10) / 10
  return out.map((p) => ({ x: r(p.x), y: r(p.y) }))
}

/** SVG path data (pitch units) for the arrow's line and head. Usable with Path2D too. */
export function arrowGeometry(points: BoardPoint[], head = 2.6): { line: string; head: string } {
  const u = points.map(toUnits)
  if (u.length < 2) return { line: '', head: '' }
  const tip = u[u.length - 1]
  // direction from a point a little way back along the stroke, so the head isn't jittery
  let back = u[u.length - 2]
  for (let i = u.length - 2; i >= 0; i--) { back = u[i]; if (dist(u[i], tip) >= head) break }
  const len = dist(back, tip) || 1
  const dx = (tip.x - back.x) / len
  const dy = (tip.y - back.y) / len
  const base = { x: tip.x - dx * head, y: tip.y - dy * head }
  const w = head * 0.45
  const f = (n: number) => n.toFixed(2)
  const headPath = `M${f(tip.x)} ${f(tip.y)}L${f(base.x - dy * w)} ${f(base.y + dx * w)}L${f(base.x + dy * w)} ${f(base.y - dx * w)}Z`

  const pts = [...u.slice(0, -1), { x: tip.x - dx * head * 0.7, y: tip.y - dy * head * 0.7 }]
  let line = `M${f(pts[0].x)} ${f(pts[0].y)}`
  if (pts.length === 2) line += `L${f(pts[1].x)} ${f(pts[1].y)}`
  else {
    for (let i = 1; i < pts.length - 1; i++) {
      const m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }
      line += `Q${f(pts[i].x)} ${f(pts[i].y)} ${f(m.x)} ${f(m.y)}`
    }
    const last = pts[pts.length - 1]
    line += `L${f(last.x)} ${f(last.y)}`
  }
  return { line, head: headPath }
}

/** The arrow nearest a board point, if within reach (pitch units). */
export function arrowAt(arrows: Arrow[], p: BoardPoint, reach = 3.5): Arrow | undefined {
  const q = toUnits(p)
  let best: Arrow | undefined
  let bestD = reach
  for (const a of arrows) {
    const u = a.points.map(toUnits)
    for (let i = 1; i < u.length; i++) {
      const d = segDist(q, u[i - 1], u[i])
      if (d < bestD) { bestD = d; best = a }
    }
  }
  return best
}

export const DASH: Record<Arrow['kind'], number[]> = { run: [], pass: [1.6, 1.1] }
