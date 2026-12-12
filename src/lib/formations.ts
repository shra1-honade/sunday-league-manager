import type { Formation, Position, Slot } from '../types'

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

export function getFormation(id: string): Formation {
  return FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0]
}
