import type { Arrow, Assignments, BoardPoint, Label, Marker, Phase, Player, Position, Roles, Slot, SubEvent } from '../types'
import { phaseSlots } from './phases'
import { ARROW_COLOR, DASH, arrowGeometry } from './arrows'

export interface SheetInput {
  teamName: string
  /** e.g. "Sun 13 Dec, away at Kings Arms" */
  heading: string
  formation: string
  slots: Slot[]
  assignments: Assignments
  /** Runs and passes drawn on the board. */
  arrows?: Arrow[]
  opponents?: Marker[]
  ball?: BoardPoint | null
  labels?: Label[]
  /** Extra boards: phases and set pieces. */
  phases?: Phase[]
  roles?: Roles
  subPlan?: SubEvent[]
  players: Player[]
  subs: Player[]
  unavailable: Player[]
}

const ROLE_TEXT: [keyof Roles, string][] = [
  ['captain', 'Captain'], ['penalties', 'Penalties'], ['freeKicks', 'Free kicks'],
  ['cornersLeft', 'Corners (left)'], ['cornersRight', 'Corners (right)'],
]

/** "Captain: Bell" etc., for roles that are set. */
export function roleLines(roles: Roles | undefined, byId: Map<string, Player>): string[] {
  if (!roles) return []
  return ROLE_TEXT.filter(([k]) => roles[k] && byId.get(roles[k]!)).map(([k, label]) => `${label}: ${byId.get(roles[k]!)!.name}`)
}

/** "60’ Okafor on for Ford" lines, in minute order. */
export function subPlanLines(subs: SubEvent[] | undefined, byId: Map<string, Player>): string[] {
  return [...(subs ?? [])].sort((a, b) => a.minute - b.minute).map((e) => {
    const on = byId.get(e.on)?.name ?? 'Sub'
    const off = e.off ? byId.get(e.off)?.name : undefined
    return `${e.minute}’ ${on} on${off ? ` for ${off}` : ''}`
  })
}

const LINE: Record<Position, 0 | 1 | 2 | 3> = {
  GK: 0, CB: 1, LB: 1, RB: 1, LWB: 1, RWB: 1,
  CDM: 2, CM: 2, CAM: 2, LM: 2, RM: 2, LW: 3, RW: 3, ST: 3,
}
const LINE_NAME = ['Keeper', 'Defence', 'Midfield', 'Attack']

const tag = (p: Player) => (p.number != null ? `${p.number} ${p.name}` : p.name)

/** The team as a WhatsApp-friendly message (WhatsApp renders *bold*). */
export function lineupText(s: SheetInput): string {
  const byId = new Map(s.players.map((p) => [p.id, p]))
  const lines: string[][] = [[], [], [], []]
  for (const slot of [...s.slots].sort((a, b) => a.x - b.x)) {
    const p = byId.get(s.assignments[slot.id] ?? '')
    if (p) lines[LINE[slot.pos]].push(tag(p))
  }
  const out = [`*${s.teamName}*`, s.heading, `Formation: *${s.formation}*`, '']
  lines.forEach((names, i) => { if (names.length) out.push(`${LINE_NAME[i]}: ${names.join(', ')}`) })
  if (s.subs.length) out.push('', `Subs: ${s.subs.map(tag).join(', ')}`)
  if (s.unavailable.length) out.push(`Not available: ${s.unavailable.map((p) => p.name).join(', ')}`)
  const roles = roleLines(s.roles, byId)
  if (roles.length) out.push('', ...roles)
  const plan = subPlanLines(s.subPlan, byId)
  if (plan.length) out.push('', '*Sub plan*', ...plan)
  if (s.phases?.length) out.push('', `Also on the board: ${s.phases.map((p) => p.name).join(', ')}`)
  return out.join('\n')
}

const C = {
  chalk: '#f3f5f1', ink: '#13201a', muted: '#59675e', line: '#d8ded7',
  pitch: '#2f7d42', pitchAlt: '#2a7139', frame: '#cfd5d1',
  kit: '#1c4ed1', kitDeep: '#12368f', kitLight: '#4f7cf0',
}
const COND = '"Barlow Semi Condensed", "Barlow", system-ui, sans-serif'
const SANS = '"Barlow", system-ui, sans-serif'

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

/** Wrap a comma-separated list into lines, never splitting a name. */
function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/(?<=,) /)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (g.measureText(next).width > maxWidth && cur) { lines.push(cur); cur = w } else cur = next
  }
  if (cur) lines.push(cur)
  return lines
}

const surname = (name: string) => {
  const parts = name.trim().split(/\s+/)
  return parts.length > 1 ? parts[parts.length - 1] : name
}

interface BoardDraw {
  slots: Slot[]
  assignments: Assignments
  byId: Map<string, Player>
  arrows?: Arrow[]
  opponents?: Marker[]
  ball?: BoardPoint | null
  labels?: Label[]
  captain?: string
}

/** Draw one framed pitch with everything on it, pitchW wide, top-left at (px, top). */
function drawBoard(g: CanvasRenderingContext2D, px: number, top: number, pitchW: number, b: BoardDraw) {
  const pitchH = Math.round((pitchW * 105) / 68)
  const unit = pitchW / 760 // sizes below are designed for a 760px pitch
  g.fillStyle = C.frame
  roundRect(g, px - 16 * unit, top - 16 * unit, pitchW + 32 * unit, pitchH + 32 * unit, 22 * unit)
  g.fill()
  g.save()
  roundRect(g, px, top, pitchW, pitchH, 8 * unit)
  g.clip()
  const band = pitchH / 10
  for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? C.pitchAlt : C.pitch; g.fillRect(px, top + i * band, pitchW, band + 1) }
  const k = pitchW / 68
  g.save()
  g.translate(px, top)
  g.scale(k, k)
  g.strokeStyle = 'rgba(255,255,255,.85)'
  g.lineWidth = 0.45
  g.strokeRect(2.5, 2.5, 63, 100)
  g.beginPath(); g.moveTo(2.5, 52.5); g.lineTo(65.5, 52.5); g.stroke()
  g.beginPath(); g.arc(34, 52.5, 8, 0, Math.PI * 2); g.stroke()
  g.strokeRect(14, 2.5, 40, 15); g.strokeRect(25, 2.5, 18, 5.2)
  g.strokeRect(14, 87.5, 40, 15); g.strokeRect(25, 97.3, 18, 5.2)
  g.beginPath(); g.arc(34, 11.5, 8, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke()
  g.beginPath(); g.arc(34, 93.5, 8, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const a of b.arrows ?? []) {
    const geo = arrowGeometry(a.points)
    const line = new Path2D(geo.line)
    g.setLineDash(DASH[a.kind])
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.15; g.stroke(line)
    g.strokeStyle = ARROW_COLOR[a.color]; g.lineWidth = 0.62; g.stroke(line)
    g.setLineDash([])
    g.fillStyle = ARROW_COLOR[a.color]; g.fill(new Path2D(geo.head))
  }
  g.restore()

  const P = (x: number, y: number) => [px + (x / 100) * pitchW, top + ((100 - y) / 100) * pitchH] as const
  g.textAlign = 'center'
  g.textBaseline = 'middle'

  // notes
  for (const l of b.labels ?? []) {
    const [cx, cy] = P(l.x, l.y)
    g.font = `600 ${26 * unit}px ${SANS}`
    const w = g.measureText(l.text).width + 20 * unit
    g.fillStyle = 'rgba(255,255,255,.93)'
    roundRect(g, cx - w / 2, cy - 19 * unit, w, 38 * unit, 7 * unit); g.fill()
    g.fillStyle = C.ink
    g.fillText(l.text, cx, cy + 1 * unit)
  }

  // opposition
  const OR = 31 * unit
  for (const o of b.opponents ?? []) {
    const [cx, cy] = P(o.x, o.y)
    g.save()
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 10 * unit; g.shadowOffsetY = 4 * unit
    const grad = g.createRadialGradient(cx - OR * 0.3, cy - OR * 0.4, OR * 0.1, cx, cy, OR)
    grad.addColorStop(0, '#ff7a6e'); grad.addColorStop(0.48, '#d23a2e'); grad.addColorStop(1, '#8f1f17')
    g.fillStyle = grad
    g.beginPath(); g.arc(cx, cy, OR, 0, Math.PI * 2); g.fill()
    g.restore()
    g.fillStyle = '#fff'
    g.font = `700 ${30 * unit}px ${COND}`
    g.fillText(String(o.n), cx, cy + 2 * unit)
  }

  // our magnets
  const R = 40 * unit
  for (const slot of b.slots) {
    const p = b.byId.get(b.assignments[slot.id] ?? '')
    const [cx, cy] = P(slot.x, slot.y)
    if (!p) {
      g.setLineDash([8 * unit, 6 * unit]); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4 * unit
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke(); g.setLineDash([])
      continue
    }
    g.save()
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14 * unit; g.shadowOffsetY = 6 * unit
    const grad = g.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R)
    grad.addColorStop(0, C.kitLight); grad.addColorStop(0.45, C.kit); grad.addColorStop(1, C.kitDeep)
    g.fillStyle = grad
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill()
    g.restore()
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = `700 ${40 * unit}px ${COND}`
    g.fillText(String(p.number ?? surname(p.name).slice(0, 2)), cx, cy + 2 * unit)
    if (p.id === b.captain) {
      const bx = cx + R * 0.78, by = cy - R * 0.78, br = R * 0.42
      g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill()
      g.strokeStyle = 'rgba(19,32,26,.35)'; g.lineWidth = 2 * unit; g.stroke()
      g.fillStyle = C.ink; g.font = `700 ${br * 1.3}px ${COND}`; g.fillText('C', bx, by + 1 * unit)
    }
    // name pill
    const name = surname(p.name)
    g.font = `600 ${26 * unit}px ${SANS}`
    const nameW = g.measureText(name).width
    g.font = `700 ${20 * unit}px ${COND}`
    const posW = g.measureText(slot.pos).width
    const pillW = nameW + posW + 34 * unit
    const pillX = Math.min(Math.max(cx - pillW / 2, px + 6 * unit), px + pitchW - pillW - 6 * unit)
    const pillY = cy + R + 8 * unit
    g.fillStyle = 'rgba(19,32,26,.82)'
    roundRect(g, pillX, pillY, pillW, 36 * unit, 8 * unit); g.fill()
    g.textAlign = 'left'
    g.fillStyle = '#fff'
    g.font = `600 ${26 * unit}px ${SANS}`
    g.fillText(name, pillX + 12 * unit, pillY + 19 * unit)
    g.fillStyle = 'rgba(255,255,255,.7)'
    g.font = `700 ${20 * unit}px ${COND}`
    g.fillText(slot.pos, pillX + 22 * unit + nameW, pillY + 19 * unit)
    g.textAlign = 'center'
  }

  // ball
  if (b.ball) {
    const [cx, cy] = P(b.ball.x, b.ball.y)
    const br = 15 * unit
    g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, br, 0, Math.PI * 2); g.fill()
    g.strokeStyle = C.ink; g.lineWidth = 2 * unit; g.stroke()
    g.fillStyle = C.ink; g.beginPath()
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; g.lineTo(cx + Math.cos(a) * br * 0.42, cy + Math.sin(a) * br * 0.42) }
    g.closePath(); g.fill()
  }
  g.restore()
  g.textBaseline = 'alphabetic'
  g.textAlign = 'left'
  return pitchH
}

/** Draw the team sheet as a 1080px-wide PNG: header, the board, extra boards, then the plan. */
export async function teamSheetImage(s: SheetInput): Promise<Blob> {
  try {
    await Promise.all([
      document.fonts.load(`700 40px ${COND}`),
      document.fonts.load(`600 28px ${SANS}`),
      document.fonts.load(`400 28px ${SANS}`),
    ])
  } catch { /* fall back to system fonts */ }

  const W = 1080
  const pitchW = 760
  const pitchH = Math.round((pitchW * 105) / 68)
  const top = 230
  const byId = new Map(s.players.map((p) => [p.id, p]))
  const phases = s.phases ?? []
  const smallW = 450
  const smallH = Math.round((smallW * 105) / 68)
  const phaseRows = Math.ceil(phases.length / 2)
  const phasesTop = top + pitchH + 70
  const phasesH = phaseRows ? phaseRows * (smallH + 110) + 10 : 0

  // measure the footer first so the canvas fits it
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = `500 30px ${SANS}`
  const subsLines = s.subs.length ? wrap(probe, `Subs: ${s.subs.map(tag).join(', ')}`, W - 140) : []
  probe.font = `400 26px ${SANS}`
  const outLines = s.unavailable.length ? wrap(probe, `Not available: ${s.unavailable.map((p) => p.name).join(', ')}`, W - 140) : []
  const roles = roleLines(s.roles, byId)
  const plan = subPlanLines(s.subPlan, byId)
  const footerH = 40 + subsLines.length * 42 + (outLines.length ? 12 + outLines.length * 36 : 0)
    + (roles.length ? 30 + roles.length * 38 : 0) + (plan.length ? 30 + 44 + plan.length * 38 : 0) + 40
  const H = phasesTop - 30 + phasesH + footerH

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')!
  g.fillStyle = C.chalk
  g.fillRect(0, 0, W, H)

  // header: crest, team, match, formation
  g.save()
  g.translate(70, 52)
  g.scale(2.2, 2.2)
  g.fillStyle = C.kit
  g.fill(new Path2D('M20 1.5 37 7v15c0 11-7.6 19-17 22.5C10.6 41 3 33 3 22V7z'))
  g.fillStyle = C.kitDeep
  g.fill(new Path2D('M20 1.5 37 7v15c0 11-7.6 19-17 22.5V1.5z'))
  g.strokeStyle = '#fff'
  g.lineWidth = 2.2
  g.beginPath(); g.moveTo(3, 17); g.lineTo(37, 17); g.stroke()
  g.restore()
  const initials = s.teamName.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'FC'
  g.fillStyle = '#fff'
  g.font = `700 28px ${COND}`
  g.textAlign = 'center'
  g.fillText(initials, 70 + 20 * 2.2, 52 + 34 * 2.2)
  g.textAlign = 'left'
  g.fillStyle = C.ink
  g.font = `700 56px ${COND}`
  g.fillText(s.teamName, 186, 112, W - 186 - 230)
  g.fillStyle = C.muted
  g.font = `500 32px ${SANS}`
  g.fillText(s.heading, 188, 162, W - 188 - 230)
  g.textAlign = 'right'
  g.fillStyle = C.kit
  g.font = `700 76px ${COND}`
  g.fillText(s.formation, W - 64, 140)
  g.textAlign = 'left'

  const base: Omit<BoardDraw, 'slots'> = { assignments: s.assignments, byId, captain: s.roles?.captain }
  drawBoard(g, (W - pitchW) / 2, top, pitchW, { ...base, slots: s.slots, arrows: s.arrows, opponents: s.opponents, ball: s.ball, labels: s.labels })

  // extra boards, two to a row
  phases.forEach((ph, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const x = 70 + col * (smallW + 80)
    const y = phasesTop + row * (smallH + 110) + 50
    g.fillStyle = C.ink
    g.font = `700 36px ${COND}`
    g.fillText(ph.name, x - 10, y - 26)
    drawBoard(g, x, y, smallW, { ...base, slots: phaseSlots(s.slots, ph), arrows: ph.arrows, opponents: ph.opponents, ball: ph.ball, labels: ph.labels })
  })

  // footer: subs, who's out, roles, sub plan
  let y = phasesTop - 30 + phasesH + 50
  g.fillStyle = C.ink
  g.font = `500 30px ${SANS}`
  for (const l of subsLines) { g.fillText(l, 70, y); y += 42 }
  if (outLines.length) {
    y += 12
    g.fillStyle = C.muted
    g.font = `400 26px ${SANS}`
    for (const l of outLines) { g.fillText(l, 70, y); y += 36 }
  }
  if (roles.length) {
    y += 30
    g.fillStyle = C.ink
    g.font = `500 28px ${SANS}`
    for (const l of roles) { g.fillText(l, 70, y); y += 38 }
  }
  if (plan.length) {
    y += 30
    g.fillStyle = C.ink
    g.font = `700 34px ${COND}`
    g.fillText('Sub plan', 70, y); y += 44
    g.font = `500 28px ${SANS}`
    for (const l of plan) { g.fillText(l, 70, y); y += 38 }
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the picture'))), 'image/png'))
}
/** "Sun 13 Dec, away at Kings Arms" or "Team for Sun 13 Dec". */
export function matchHeading(date: string, opponent?: string, venue?: 'H' | 'A'): string {
  const d = new Date(`${date}T12:00:00`)
  const day = isNaN(d.getTime()) ? date : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  if (!opponent) return `Team for ${day}`
  return `${day}, ${venue === 'A' ? 'away at' : 'home to'} ${opponent}`
}

export const whatsappLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`
