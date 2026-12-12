import type { Player, Position } from '../types'

export const POSITION_LABEL: Record<Position, string> = {
  GK: 'Goalkeeper',
  RB: 'Right back', CB: 'Centre back', LB: 'Left back',
  RWB: 'Right wing-back', LWB: 'Left wing-back',
  CDM: 'Defensive mid', CM: 'Central mid', CAM: 'Attacking mid',
  RM: 'Right mid', LM: 'Left mid',
  RW: 'Right wing', LW: 'Left wing', ST: 'Striker',
}

export type Line = 'GK' | 'DEF' | 'MID' | 'FWD'

export const POSITION_LINE: Record<Position, Line> = {
  GK: 'GK',
  RB: 'DEF', CB: 'DEF', LB: 'DEF', RWB: 'DEF', LWB: 'DEF',
  CDM: 'MID', CM: 'MID', CAM: 'MID', RM: 'MID', LM: 'MID',
  RW: 'FWD', LW: 'FWD', ST: 'FWD',
}

/**
 * How well a player whose natural position is the key can cover each other
 * position (0–1). Symmetric pairs are listed once and mirrored below.
 * Anything not listed defaults to 0.25 for outfield and 0.05 involving GK.
 */
const PAIRS: [Position, Position, number][] = [
  ['RB', 'RWB', 0.95], ['LB', 'LWB', 0.95],
  ['RB', 'LB', 0.7], ['RWB', 'LWB', 0.7],
  ['RB', 'CB', 0.65], ['LB', 'CB', 0.65],
  ['RWB', 'RM', 0.8], ['LWB', 'LM', 0.8],
  ['RB', 'RM', 0.6], ['LB', 'LM', 0.6],
  ['CB', 'CDM', 0.7], ['CB', 'RWB', 0.45], ['CB', 'LWB', 0.45],
  ['CDM', 'CM', 0.85], ['CM', 'CAM', 0.8], ['CDM', 'CAM', 0.55],
  ['CM', 'RM', 0.65], ['CM', 'LM', 0.65],
  ['RM', 'LM', 0.75], ['RM', 'RW', 0.9], ['LM', 'LW', 0.9],
  ['RW', 'LW', 0.8], ['RM', 'LW', 0.65], ['LM', 'RW', 0.65],
  ['CAM', 'ST', 0.65], ['CAM', 'RW', 0.6], ['CAM', 'LW', 0.6],
  ['ST', 'RW', 0.65], ['ST', 'LW', 0.65],
  ['CDM', 'RB', 0.45], ['CDM', 'LB', 0.45],
]

const COMPAT = new Map<string, number>()
for (const [a, b, v] of PAIRS) {
  COMPAT.set(`${a}>${b}`, v)
  COMPAT.set(`${b}>${a}`, v)
}

export function positionCompat(natural: Position, target: Position): number {
  if (natural === target) return 1
  if (natural === 'GK' || target === 'GK') return 0.05
  return COMPAT.get(`${natural}>${target}`) ?? 0.25
}

/**
 * Fit of a player for a position, 0–1. Listed positions score highest
 * (1st = 1.0, then 0.92, 0.86 …); otherwise the best compatibility from any
 * listed position, slightly discounted.
 */
export function playerFit(player: Player, target: Position): number {
  const idx = player.positions.indexOf(target)
  if (idx === 0) return 1
  if (idx > 0) return Math.max(0.8, 0.98 - idx * 0.06)
  let best = 0.05
  player.positions.forEach((p, i) => {
    best = Math.max(best, positionCompat(p, target) * (i === 0 ? 0.9 : 0.8))
  })
  if (player.positions.length === 0) best = target === 'GK' ? 0.05 : 0.3
  return best
}
