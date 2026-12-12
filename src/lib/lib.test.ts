import { describe, expect, it } from 'vitest'
import type { Match, Player } from '../types'
import { demoData } from './demo'
import { FORMATIONS, getFormation } from './formations'
import { hungarian } from './hungarian'
import { matchInsights } from './insights'
import { autoPick, reshape, suggestFormations } from './lineup'
import { playerFit } from './positions'
import { formationRecords, playerStats, resultOf, teamRecord } from './stats'

const P = (id: string, positions: Player['positions'], rating = 6): Player => ({
  id, name: id, positions, rating, foot: 'R', active: true,
})

describe('hungarian', () => {
  it('finds the minimum-cost assignment', () => {
    const cost = [
      [4, 1, 3],
      [2, 0, 5],
      [3, 2, 2],
    ]
    const a = hungarian(cost)
    const total = a.reduce((s, j, i) => s + cost[i][j], 0)
    expect(total).toBe(5) // 1 + 2 + 2
    expect(new Set(a).size).toBe(3)
  })

  it('handles more columns than rows', () => {
    const a = hungarian([[5, 1, 9, 9], [1, 5, 9, 9]])
    expect(a).toEqual([1, 0])
  })
})

describe('playerFit', () => {
  it('ranks natural > listed > compatible > unrelated', () => {
    const p = P('x', ['RB', 'CB'])
    expect(playerFit(p, 'RB')).toBe(1)
    expect(playerFit(p, 'CB')).toBeGreaterThan(playerFit(p, 'RWB'))
    expect(playerFit(p, 'RWB')).toBeGreaterThan(playerFit(p, 'ST'))
    expect(playerFit(p, 'GK')).toBeLessThan(0.1)
  })
})

describe('formations', () => {
  it('all have 11 unique slots and exactly one GK', () => {
    for (const f of FORMATIONS) {
      expect(f.slots).toHaveLength(11)
      expect(new Set(f.slots.map((s) => s.id)).size).toBe(11)
      expect(f.slots.filter((s) => s.pos === 'GK')).toHaveLength(1)
    }
  })
})

describe('autoPick', () => {
  const squad = [
    P('gk', ['GK'], 5), P('gk2', ['GK'], 3),
    P('rb', ['RB']), P('lb', ['LB']), P('cb1', ['CB'], 8), P('cb2', ['CB'], 7),
    P('rm', ['RM']), P('lm', ['LM']), P('cm1', ['CM'], 9), P('cm2', ['CDM', 'CM']),
    P('st1', ['ST'], 9), P('st2', ['ST'], 7), P('st3', ['ST'], 2),
  ]

  it('puts everyone in their natural position when possible', () => {
    const f = getFormation('4-4-2')
    const r = autoPick(f, squad)
    for (const slot of f.slots) {
      const pl = squad.find((p) => p.id === r.assignments[slot.id])!
      expect(pl.positions).toContain(slot.pos)
    }
    expect(r.bench.sort()).toEqual(['gk2', 'st3'])
    expect(r.avgFit).toBeGreaterThan(0.95)
  })

  it('never puts an outfielder in goal when a keeper exists', () => {
    const r = autoPick(getFormation('4-3-3'), squad)
    expect(r.assignments.GK1).toBe('gk')
  })

  it('respects locked slots', () => {
    const r = autoPick(getFormation('4-4-2'), squad, new Map(), { ST1: 'st3' })
    expect(r.assignments.ST1).toBe('st3')
    expect(Object.values(r.assignments).filter((x) => x === 'st3')).toHaveLength(1)
  })

  it('leaves slots empty when short of players', () => {
    const r = autoPick(getFormation('4-4-2'), squad.slice(0, 5))
    expect(Object.values(r.assignments).filter(Boolean)).toHaveLength(5)
  })

  it('reshape keeps the same XI', () => {
    const a = autoPick(getFormation('4-4-2'), squad)
    const b = reshape(getFormation('4-3-3'), a.assignments, squad)
    expect(new Set(Object.values(b.assignments))).toEqual(new Set(Object.values(a.assignments)))
  })
})

describe('stats and suggestions on demo data', () => {
  const data = demoData()

  it('computes records consistently', () => {
    const team = teamRecord(data.matches)
    expect(team.p).toBe(data.matches.length)
    expect(team.w + team.d + team.l).toBe(team.p)
    const byF = formationRecords(data.matches)
    const sum = [...byF.values()].reduce((a, r) => a + r.p, 0)
    expect(sum).toBe(team.p)
  })

  it('player goals add up to recorded goals', () => {
    const ps = playerStats(data.players, data.matches)
    const goals = [...ps.values()].reduce((a, s) => a + s.goals, 0)
    const gf = data.matches.reduce((a, m) => a + m.goalsFor, 0)
    expect(goals).toBe(gf)
  })

  it('ranks every formation with reasons', () => {
    const s = suggestFormations(data.players, data.players, data.matches)
    expect(s).toHaveLength(FORMATIONS.length)
    expect(s[0].score).toBeGreaterThanOrEqual(s[s.length - 1].score)
    expect(s.every((x) => x.reasons.length >= 2)).toBe(true)
  })

  it('produces match insights', () => {
    const m = data.matches[data.matches.length - 1]
    const ins = matchInsights(m, data.players, data.matches)
    expect(ins.length).toBeGreaterThan(0)
  })
})

it('resultOf', () => {
  expect(resultOf({ goalsFor: 2, goalsAgainst: 1 } as Match)).toBe('W')
  expect(resultOf({ goalsFor: 1, goalsAgainst: 1 } as Match)).toBe('D')
  expect(resultOf({ goalsFor: 0, goalsAgainst: 1 } as Match)).toBe('L')
})
