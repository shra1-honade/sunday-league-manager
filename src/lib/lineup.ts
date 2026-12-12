import type { Assignments, Formation, Match, Player, Position } from '../types'
import { formationsFor } from './formations'
import type { Format } from '../types'
import { hungarian } from './hungarian'
import { playerFit } from './positions'
import { average, formationRecords, playerStats, teamRecord, type PlayerStats, type Record_ } from './stats'

export type StatsMap = Map<string, PlayerStats>

/** Player strength independent of position, 0–1: blend of manager rating and recent form. */
export function playerQuality(player: Player, ps?: PlayerStats): number {
  const base = player.rating / 10
  const form = ps ? average(ps.recentRatings) : null
  return form == null ? base : 0.6 * base + 0.4 * (form / 10)
}

/** Bonus/penalty from how this player has actually performed in this position. */
function experienceAdj(pos: Position, ps?: PlayerStats): number {
  if (!ps || ps.avgRating == null) return 0
  const line = ps.byPosition[pos]
  if (!line || line.rated < 2) return 0
  return (0.15 * (line.ratingSum / line.rated - ps.avgRating)) / 10
}

export function slotScore(player: Player, pos: Position, ps?: PlayerStats): number {
  const fit = playerFit(player, pos)
  return Math.max(0, fit * (playerQuality(player, ps) + experienceAdj(pos, ps)))
}

export interface PickResult {
  assignments: Assignments
  bench: string[]
  /** Mean slot score across all slots (empty slots count 0), 0–1. */
  strength: number
  /** Mean position fit of the filled slots, 0–1. */
  avgFit: number
}

/**
 * Optimal XI for a formation: maximises total slot score with the Hungarian
 * algorithm. `locked` slots keep their player and are excluded from the search.
 */
export function autoPick(
  formation: Formation,
  available: Player[],
  stats: StatsMap = new Map(),
  locked: Assignments = {},
): PickResult {
  const assignments: Assignments = {}
  const lockedPlayers = new Set<string>()
  for (const slot of formation.slots) {
    const pid = locked[slot.id]
    if (pid && available.some((p) => p.id === pid)) {
      assignments[slot.id] = pid
      lockedPlayers.add(pid)
    }
  }
  const openSlots = formation.slots.filter((s) => !assignments[s.id])
  const pool = available.filter((p) => !lockedPlayers.has(p.id))

  if (openSlots.length > 0) {
    // rows = slots, cols = players + dummies (an empty slot costs 0)
    const cols = Math.max(pool.length, openSlots.length)
    const cost = openSlots.map((slot) =>
      Array.from({ length: cols }, (_, j) =>
        j < pool.length ? -slotScore(pool[j], slot.pos, stats.get(pool[j].id)) : 0,
      ),
    )
    const match = hungarian(cost)
    openSlots.forEach((slot, i) => {
      const j = match[i]
      assignments[slot.id] = j >= 0 && j < pool.length ? pool[j].id : null
    })
  }

  return finish(formation, assignments, available, stats)
}

export function evaluate(
  formation: Formation,
  assignments: Assignments,
  players: Player[],
  stats: StatsMap = new Map(),
): { strength: number; avgFit: number } {
  const byId = new Map(players.map((p) => [p.id, p]))
  let total = 0
  let fitSum = 0
  let filled = 0
  for (const slot of formation.slots) {
    const p = byId.get(assignments[slot.id] ?? '')
    if (!p) continue
    total += slotScore(p, slot.pos, stats.get(p.id))
    fitSum += playerFit(p, slot.pos)
    filled++
  }
  return {
    strength: formation.slots.length ? total / formation.slots.length : 0,
    avgFit: filled ? fitSum / filled : 0,
  }
}

function finish(formation: Formation, assignments: Assignments, available: Player[], stats: StatsMap): PickResult {
  const used = new Set(Object.values(assignments).filter(Boolean) as string[])
  const bench = available
    .filter((p) => !used.has(p.id))
    .sort((a, b) => playerQuality(b, stats.get(b.id)) - playerQuality(a, stats.get(a.id)))
    .map((p) => p.id)
  return { assignments, bench, ...evaluate(formation, assignments, available, stats) }
}

/** Move the current XI into a new formation, keeping the same players where possible. */
export function reshape(
  to: Formation,
  current: Assignments,
  available: Player[],
  stats: StatsMap = new Map(),
): PickResult {
  const xiIds = new Set(Object.values(current).filter(Boolean) as string[])
  const xi = available.filter((p) => xiIds.has(p.id))
  const firstPass = autoPick(to, xi, stats)
  // fill any gaps (e.g. the XI was short) from the rest of the squad
  return autoPick(to, available, stats, firstPass.assignments)
}

export interface FormationSuggestion {
  formation: Formation
  pick: PickResult
  record: Record_ | undefined
  /** PPG shrunk toward the team average so 1 lucky game doesn't dominate. */
  adjustedPpg: number
  score: number
  reasons: string[]
}

const PRIOR_GAMES = 3

export function suggestFormations(
  available: Player[],
  players: Player[],
  matches: Match[],
  format: Format = 11,
): FormationSuggestion[] {
  const stats = playerStats(players, matches)
  const records = formationRecords(matches)
  const team = teamRecord(matches)
  const prior = team.p ? team.ppg : 1.3
  const byId = new Map(players.map((p) => [p.id, p]))

  const out = formationsFor(format).map((formation) => {
    const pick = autoPick(formation, available, stats)
    const record = records.get(formation.id)
    const n = record?.p ?? 0
    const adjustedPpg = ((record?.ppg ?? 0) * n + prior * PRIOR_GAMES) / (n + PRIOR_GAMES)
    const score = 0.75 * pick.strength + 0.25 * (adjustedPpg / 3)

    const reasons: string[] = []
    reasons.push(`Players fit their positions ${Math.round(pick.avgFit * 100)}%`)
    const misfits = formation.slots
      .map((s) => ({ s, p: byId.get(pick.assignments[s.id] ?? '') }))
      .filter((x) => x.p && playerFit(x.p, x.s.pos) < 0.7)
    if (misfits.length) {
      reasons.push(
        `Out of position: ${misfits.map((x) => `${x.p!.name} at ${x.s.pos}`).join(', ')}`,
      )
    }
    const empty = formation.slots.filter((s) => !pick.assignments[s.id]).length
    if (empty) reasons.push(`Short by ${empty} player${empty > 1 ? 's' : ''}`)
    if (record) {
      reasons.push(
        `Won ${record.w}, drew ${record.d}, lost ${record.l}: ${record.ppg.toFixed(2)} points a game`,
      )
    } else {
      reasons.push('Not tried yet this season')
    }
    return { formation, pick, record, adjustedPpg, score, reasons }
  })
  return out.sort((a, b) => b.score - a.score)
}
