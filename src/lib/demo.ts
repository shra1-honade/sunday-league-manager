import type { AppData } from '../store'
import { statsFromLineup } from '../store'
import type { Match, Player, Position } from '../types'
import { getFormation } from './formations'
import { autoPick } from './lineup'

/** Deterministic PRNG so demo data is the same every time. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

const SQUAD: [string, number, Position[], number, 'L' | 'R' | 'B'][] = [
  ['Dave Morris', 1, ['GK'], 7, 'R'],
  ['Sam Okafor', 13, ['GK', 'CB'], 5, 'R'],
  ['Liam Carter', 2, ['RB', 'RWB'], 6, 'R'],
  ['Josh Patel', 5, ['CB'], 7, 'R'],
  ['Kieran Walsh', 6, ['CB', 'CDM'], 8, 'L'],
  ['Tom Reid', 3, ['LB', 'LWB', 'LM'], 6, 'L'],
  ['Marcus Bell', 4, ['CDM', 'CM'], 7, 'R'],
  ['Ryan Hughes', 8, ['CM', 'CAM'], 8, 'R'],
  ['Danny Shaw', 10, ['CAM', 'ST'], 7, 'B'],
  ['Ali Hassan', 7, ['RM', 'RW'], 7, 'R'],
  ['Connor Price', 11, ['LM', 'LW'], 6, 'L'],
  ['Jamie Ford', 9, ['ST'], 8, 'R'],
  ['Ben Cole', 14, ['ST', 'RW'], 6, 'R'],
  ['Nathan Gray', 15, ['CB', 'RB'], 5, 'R'],
  ['Owen Lloyd', 16, ['CM', 'RM'], 5, 'R'],
  ['Pete Doyle', 17, ['LB', 'CB'], 4, 'L'],
]

const OPPONENTS = ['Red Lion FC', 'Kings Arms', 'Athletico Lewisham', 'Dog & Duck', 'Real Madrink', 'Inter Mi-anan']

export function demoData(): AppData {
  const r = rng(42)
  const players: Player[] = SQUAD.map(([name, number, positions, rating, foot], i) => ({
    id: `p${i + 1}`, name, number, positions, rating, foot, active: true,
  }))

  const shapes = ['4-4-2', '4-4-2', '4-3-3', '4-4-2', '3-5-2', '4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '4-4-2']
  const matches: Match[] = shapes.map((fid, i) => {
    const formation = getFormation(fid)
    const unavailable = new Set(players.filter(() => r() < 0.15).map((p) => p.id))
    const available = players.filter((p) => !unavailable.has(p.id))
    const pick = autoPick(formation, available)
    const bench = pick.bench.slice(0, 4)
    const stats = statsFromLineup(formation.slots, pick.assignments, bench)
    const style = fid === '3-5-2' ? -0.8 : fid === '4-3-3' ? 0.3 : 0.2
    const gf = Math.max(0, Math.round(r() * 3.5 + style))
    const ga = Math.max(0, Math.round(r() * 3 - style * 0.8))

    // distribute goals among attackers mostly
    const starters = stats.filter((s) => s.started)
    const weight = (pos: Position | null) =>
      pos === 'ST' ? 5 : pos === 'CAM' || pos === 'LW' || pos === 'RW' ? 3 : pos === 'GK' ? 0 : 1
    for (let g = 0; g < gf; g++) {
      const total = starters.reduce((a, s) => a + weight(s.pos), 0)
      let pickW = r() * total
      const scorer = starters.find((s) => (pickW -= weight(s.pos)) < 0) ?? starters[0]
      scorer.goals++
      const helper = starters[Math.floor(r() * starters.length)]
      if (helper !== scorer && r() < 0.7) helper.assists++
    }
    for (const s of starters) {
      const base = players.find((p) => p.id === s.playerId)!.rating
      s.rating = Math.min(10, Math.max(3, Math.round(base - 1 + r() * 3 + (gf - ga) * 0.3 + s.goals)))
    }
    // two subs come on
    for (const s of stats.filter((x) => !x.started).slice(0, 2)) {
      s.pos = players.find((p) => p.id === s.playerId)!.positions[0]
      s.rating = 6
    }

    const d = new Date(Date.UTC(2026, 8, 6 + i * 7))
    return {
      id: `m${i + 1}`,
      date: d.toISOString().slice(0, 10),
      opponent: OPPONENTS[i % OPPONENTS.length],
      venue: i % 2 ? 'A' : 'H',
      status: 'played',
      formationId: fid,
      lineup: pick.assignments,
      bench,
      goalsFor: gf,
      goalsAgainst: ga,
      stats,
      notes: '',
      whatWorked: '',
      toImprove: '',
    }
  })

  return {
    teamName: 'Old Boys Sunday XI',
    players,
    matches,
    draft: { formationId: '4-4-2', assignments: {}, unavailable: [] },
  }
}
