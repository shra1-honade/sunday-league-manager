import { uid } from '../store'
import type { BoardPoint, Phase, PhaseKind, Position, Roles, Slot } from '../types'

export const PHASE_NAME: Record<PhaseKind, string> = {
  attack: 'In possession',
  defend: 'Out of possession',
  'corner-for': 'Corner for',
  'corner-against': 'Corner against',
  'free-kick': 'Free kick for',
  'kick-off': 'Kick-off',
  custom: 'New board',
}

export const PHASE_HINT: Record<PhaseKind, string> = {
  attack: 'Full-backs push on, everyone steps up.',
  defend: 'Compact and narrow, ready to win it back.',
  'corner-for': 'Big players in the box, two stay back.',
  'corner-against': 'Everyone back, one left up for the counter.',
  'free-kick': 'Set-up for a free kick near their box.',
  'kick-off': 'Everyone in our half for the start.',
  custom: 'A copy of the line-up to draw on.',
}

const clamp = (v: number) => Math.min(97, Math.max(3, v))
const r1 = (n: number) => Math.round(n * 10) / 10

/** Which slots go into the box first: aerial and central players. */
const BOX_PRIORITY: Position[] = ['CB', 'ST', 'CDM', 'CM', 'CAM', 'LB', 'RB', 'LWB', 'RWB', 'LM', 'RM', 'LW', 'RW']
const byPriority = (a: Slot, b: Slot) => BOX_PRIORITY.indexOf(a.pos) - BOX_PRIORITY.indexOf(b.pos)

/** Slot a taker stands in, if they're on the board. */
const slotOf = (playerId: string | undefined, slots: Slot[], assignments: Record<string, string | null>) =>
  playerId ? slots.find((s) => assignments[s.id] === playerId) : undefined

/** Build a new board from the line-up, with players placed sensibly for the situation. */
export function createPhase(kind: PhaseKind, slots: Slot[], assignments: Record<string, string | null>, roles: Roles = {}): Phase {
  const pos: Record<string, BoardPoint> = {}
  const put = (s: Slot, x: number, y: number) => { pos[s.id] = { x: r1(clamp(x)), y: r1(clamp(y)) } }
  const gk = slots.find((s) => s.pos === 'GK')
  const out = slots.filter((s) => s !== gk)
  let ball: BoardPoint | null = null

  switch (kind) {
    case 'attack':
      for (const s of slots) {
        if (s === gk) { put(s, s.x, s.y + 8); continue }
        const fullBack = ['LB', 'RB', 'LWB', 'RWB'].includes(s.pos)
        put(s, 50 + (s.x - 50) * 1.08, s.y + (fullBack ? 24 : 13))
      }
      break
    case 'defend':
      for (const s of slots) {
        if (s === gk) { put(s, s.x, s.y); continue }
        put(s, 50 + (s.x - 50) * 0.8, s.y * 0.8)
      }
      break
    case 'free-kick': {
      ball = { x: 50, y: 74 }
      const taker = slotOf(roles.freeKicks, out, assignments)
      for (const s of slots) {
        if (s === gk) { put(s, s.x, s.y + 8); continue }
        if (s === taker) { put(s, 46, 71); continue }
        const fullBack = ['LB', 'RB', 'LWB', 'RWB'].includes(s.pos)
        put(s, 50 + (s.x - 50) * 1.08, s.y + (fullBack ? 22 : 15))
      }
      break
    }
    case 'kick-off': {
      ball = { x: 50, y: 50 }
      const striker = [...out].sort((a, b) => b.y - a.y || Math.abs(a.x - 50) - Math.abs(b.x - 50))[0]
      for (const s of slots) {
        if (s === striker) { put(s, 43, 48); continue }
        // the whole team scales back into our half, keeping the gaps between the lines
        put(s, s.x, s === gk ? s.y : 6 + (s.y - 6) * (41 / 84))
      }
      break
    }
    case 'corner-for': {
      ball = { x: 98.5, y: 98.5 }
      if (gk) put(gk, 50, 14)
      const chosen = slotOf(roles.cornersRight, out, assignments)
      const sorted = out.filter((s) => s !== chosen).sort((a, b) => a.y - b.y)
      const stay = sorted.slice(0, slots.length >= 9 ? 2 : 1)
      if (stay.length === 2) { put(stay[0], 36, 44); put(stay[1], 64, 44) } else if (stay[0]) put(stay[0], 50, 42)
      let rest = out.filter((s) => !stay.includes(s))
      const taker = chosen ?? [...rest].sort((a, b) => b.x - a.x)[0]
      if (taker) { put(taker, 93, 95); rest = rest.filter((s) => s !== taker) }
      // spaced for full-size magnets: three on the six-yard line, four across the penalty spot, one on the edge
      const spots = [[36, 94], [50, 94], [64, 94], [43, 84], [57, 84], [29, 84], [71, 84], [50, 74], [30, 72]]
      rest.sort(byPriority).forEach((s, i) => { const [x, y] = spots[i] ?? [50, 70]; put(s, x, y) })
      break
    }
    case 'corner-against': {
      ball = { x: 1.5, y: 1.5 }
      if (gk) put(gk, 50, 6)
      let rest = [...out]
      const outlet = [...rest].sort((a, b) => b.y - a.y)[0]
      if (outlet) { put(outlet, 50, 48); rest = rest.filter((s) => s !== outlet) }
      if (slots.length >= 9) {
        const wide = rest.filter((s) => ['LB', 'RB', 'LWB', 'RWB', 'LM', 'RM', 'LW', 'RW'].includes(s.pos)).sort((a, b) => a.x - b.x)
        const posts = wide.length >= 2 ? [wide[0], wide[wide.length - 1]] : rest.slice(0, 2)
        put(posts[0], 35, 6); put(posts[1], 65, 6)
        rest = rest.filter((s) => !posts.includes(s))
      }
      const spots = [[29, 17], [43, 17], [57, 17], [71, 17], [36, 28], [50, 28], [64, 28], [50, 38]]
      rest.sort(byPriority).forEach((s, i) => { const [x, y] = spots[i] ?? [50, 28]; put(s, x, y) })
      break
    }
    case 'custom':
      for (const s of slots) put(s, s.x, s.y)
      break
  }
  return { id: uid().slice(0, 8), name: PHASE_NAME[kind], kind, positions: pos, arrows: [], opponents: [], ball, labels: [] }
}

/** The line-up's slots as they stand in a phase. */
export function phaseSlots(slots: Slot[], phase?: Phase): Slot[] {
  if (!phase) return slots
  return slots.map((s) => (phase.positions[s.id] ? { ...s, ...phase.positions[s.id] } : s))
}
