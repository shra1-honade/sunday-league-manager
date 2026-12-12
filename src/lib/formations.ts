import type { Format, Formation, Position, Slot } from '../types'

type SlotSpec = [Position, number, number]

function build(id: string, specs: SlotSpec[]): Formation {
  const seen: Record<string, number> = {}
  const slots: Slot[] = specs.map(([pos, x, y]) => {
    seen[pos] = (seen[pos] ?? 0) + 1
    return { id: `${pos}${seen[pos]}`, pos, x, y }
  })
  return { id, name: id, slots }
}

const GK: SlotSpec = ['GK', 50, 6]
const BACK4: SlotSpec[] = [['LB', 14, 26], ['CB', 38, 21], ['CB', 62, 21], ['RB', 86, 26]]
const BACK3: SlotSpec[] = [['CB', 26, 22], ['CB', 50, 19], ['CB', 74, 22]]
const BACK5: SlotSpec[] = [['LWB', 10, 32], ['CB', 30, 21], ['CB', 50, 19], ['CB', 70, 21], ['RWB', 90, 32]]

/** 11-a-side presets. */
export const FORMATIONS: Formation[] = [
  build('4-4-2', [GK, ...BACK4,
    ['LM', 14, 54], ['CM', 38, 50], ['CM', 62, 50], ['RM', 86, 54],
    ['ST', 38, 82], ['ST', 62, 82]]),
  build('4-3-3', [GK, ...BACK4,
    ['CM', 30, 50], ['CDM', 50, 40], ['CM', 70, 50],
    ['LW', 16, 76], ['ST', 50, 84], ['RW', 84, 76]]),
  build('4-2-3-1', [GK, ...BACK4,
    ['CDM', 38, 40], ['CDM', 62, 40],
    ['LW', 16, 64], ['CAM', 50, 63], ['RW', 84, 64],
    ['ST', 50, 85]]),
  build('4-1-4-1', [GK, ...BACK4,
    ['CDM', 50, 38],
    ['LM', 14, 57], ['CM', 38, 55], ['CM', 62, 55], ['RM', 86, 57],
    ['ST', 50, 84]]),
  build('3-5-2', [GK, ...BACK3,
    ['LWB', 10, 50], ['CM', 34, 52], ['CDM', 50, 40], ['CM', 66, 52], ['RWB', 90, 50],
    ['ST', 38, 82], ['ST', 62, 82]]),
  build('3-4-3', [GK, ...BACK3,
    ['LM', 12, 52], ['CM', 38, 48], ['CM', 62, 48], ['RM', 88, 52],
    ['LW', 18, 78], ['ST', 50, 84], ['RW', 82, 78]]),
  build('5-3-2', [GK, ...BACK5,
    ['CM', 30, 52], ['CM', 50, 46], ['CM', 70, 52],
    ['ST', 38, 82], ['ST', 62, 82]]),
]

const BACK3_SMALL: SlotSpec[] = [['LB', 18, 26], ['CB', 50, 21], ['RB', 82, 26]]
const BACK2: SlotSpec[] = [['CB', 32, 23], ['CB', 68, 23]]

/** 9-a-side presets. */
export const FORMATIONS_9: Formation[] = [
  build('3-3-2', [GK, ...BACK3_SMALL, ['LM', 16, 52], ['CM', 50, 48], ['RM', 84, 52], ['ST', 36, 80], ['ST', 64, 80]]),
  build('3-2-3', [GK, ...BACK3_SMALL, ['CM', 34, 48], ['CM', 66, 48], ['LW', 18, 74], ['ST', 50, 82], ['RW', 82, 74]]),
  build('2-4-2', [GK, ...BACK2, ['LM', 14, 52], ['CM', 38, 48], ['CM', 62, 48], ['RM', 86, 52], ['ST', 36, 80], ['ST', 64, 80]]),
  build('3-1-3-1', [GK, ...BACK3_SMALL, ['CDM', 50, 38], ['LM', 16, 58], ['CAM', 50, 62], ['RM', 84, 58], ['ST', 50, 84]]),
]

/** 7-a-side presets. */
export const FORMATIONS_7: Formation[] = [
  build('2-3-1', [GK, ...BACK2, ['LM', 15, 52], ['CM', 50, 48], ['RM', 85, 52], ['ST', 50, 80]]),
  build('3-2-1', [GK, ...BACK3_SMALL, ['CM', 34, 50], ['CM', 66, 50], ['ST', 50, 80]]),
  build('2-1-2-1', [GK, ...BACK2, ['CDM', 50, 40], ['LM', 18, 58], ['RM', 82, 58], ['ST', 50, 82]]),
  build('3-1-2', [GK, ...BACK3_SMALL, ['CM', 50, 48], ['ST', 36, 80], ['ST', 64, 80]]),
]

const BY_FORMAT: Record<Format, Formation[]> = { 11: FORMATIONS, 9: FORMATIONS_9, 7: FORMATIONS_7 }
export const ALL_FORMATIONS: Formation[] = [...FORMATIONS, ...FORMATIONS_9, ...FORMATIONS_7]

export const formationsFor = (format: Format): Formation[] => BY_FORMAT[format] ?? FORMATIONS

export const formatLabel = (format: Format) => `${format}-a-side`

export function getFormation(id: string, format: Format = 11): Formation {
  return ALL_FORMATIONS.find((f) => f.id === id) ?? formationsFor(format)[0]
}

/**
 * Where on the board each role lives (x0, x1, y0, y1 in board %).
 * Zones overlap on purpose: a magnet keeps its role while it stays in that
 * role's zone, so small nudges never flip a left-back into a centre-back.
 */
const ZONES: Record<Position, [number, number, number, number]> = {
  GK: [25, 75, 0, 14],
  CB: [18, 82, 10, 32],
  LB: [0, 26, 12, 36],
  RB: [74, 100, 12, 36],
  LWB: [0, 22, 28, 60],
  RWB: [78, 100, 28, 60],
  CDM: [22, 78, 30, 46],
  CM: [20, 80, 40, 60],
  LM: [0, 26, 40, 66],
  RM: [74, 100, 40, 66],
  CAM: [25, 75, 56, 74],
  LW: [0, 32, 60, 90],
  RW: [68, 100, 60, 90],
  ST: [22, 78, 70, 100],
}

const inZone = (pos: Position, x: number, y: number) => {
  const [x0, x1, y0, y1] = ZONES[pos]
  return x >= x0 && x <= x1 && y >= y0 && y <= y1
}

/** The role a magnet at (x, y) plays. Keeps `current` while it still fits. */
export function inferPosition(x: number, y: number, current?: Position): Position {
  if (current && inZone(current, x, y)) return current
  let best: Position = 'CM'
  let bestD = Infinity
  let bestInside = false
  for (const pos of Object.keys(ZONES) as Position[]) {
    const [x0, x1, y0, y1] = ZONES[pos]
    const inside = inZone(pos, x, y)
    // distance from the zone's centre, relative to the zone's size
    const d = Math.hypot(((x0 + x1) / 2 - x) / (x1 - x0), ((y0 + y1) / 2 - y) / (y1 - y0))
    if ((inside && !bestInside) || (inside === bestInside && d < bestD)) {
      best = pos
      bestD = d
      bestInside = inside
    }
  }
  return best
}

const LINE: Record<Position, 'GK' | 'D' | 'M' | 'F'> = {
  GK: 'GK', CB: 'D', LB: 'D', RB: 'D', LWB: 'D', RWB: 'D',
  CDM: 'M', CM: 'M', CAM: 'M', LM: 'M', RM: 'M', LW: 'F', RW: 'F', ST: 'F',
}

const roleKey = (slots: Slot[]) => slots.map((s) => s.pos).sort().join(',')

/** The preset whose roles match exactly, if any. */
export function presetOf(slots: Slot[]): Formation | undefined {
  const key = roleKey(slots)
  return ALL_FORMATIONS.find((f) => roleKey(f.slots) === key)
}

/** "4-4-2" when the roles match a preset exactly, else defenders-midfield-forwards. */
export function shapeLabel(slots: Slot[]): string {
  const key = roleKey(slots)
  const preset = ALL_FORMATIONS.find((f) => roleKey(f.slots) === key)
  if (preset) return preset.id
  const n = (l: string) => slots.filter((s) => LINE[s.pos] === l).length
  return [n('D'), n('M'), n('F')].join('-')
}

/** Slots a match or team sheet was played in (older data only has a preset id). */
export function slotsOf(x: { formationId: string; shape?: Slot[] }): Slot[] {
  return x.shape?.length ? x.shape : getFormation(x.formationId).slots
}

export function asFormation(slots: Slot[]): Formation {
  const label = shapeLabel(slots)
  return { id: label, name: label, slots }
}
