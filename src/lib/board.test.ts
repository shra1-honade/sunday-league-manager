import { describe, expect, it } from 'vitest'
import { ALL_FORMATIONS as FORMATIONS, FORMATIONS as ELEVEN, FORMATIONS_7, FORMATIONS_9, inferPosition, shapeLabel } from './formations'
import { autoPick } from './lineup'
import { demoData } from './demo'
import { positionCompat } from './positions'

describe('inferPosition', () => {
  it('every preset slot keeps its role where it stands', () => {
    for (const f of FORMATIONS) for (const s of f.slots) expect(inferPosition(s.x, s.y, s.pos), `${f.id} ${s.id}`).toBe(s.pos)
  })
  it('a fresh drop on a preset spot reads as that role or a close cousin', () => {
    for (const f of FORMATIONS)
      for (const s of f.slots) expect(positionCompat(inferPosition(s.x, s.y), s.pos), `${f.id} ${s.id}`).toBeGreaterThanOrEqual(0.75)
  })
  it('small nudges keep the role; big moves change it', () => {
    expect(inferPosition(20, 30, 'LB')).toBe('LB')
    expect(inferPosition(15, 75, 'LB')).toBe('LW')
    expect(inferPosition(50, 85, 'CM')).toBe('ST')
    expect(inferPosition(50, 5, 'CB')).toBe('GK')
  })
})

describe('shapeLabel', () => {
  it('names presets exactly', () => {
    for (const f of FORMATIONS) expect(shapeLabel(f.slots)).toBe(f.id)
  })
  it('falls back to defenders-midfield-forwards', () => {
    const f = ELEVEN[0].slots.map((s) => (s.id === 'ST2' ? { ...s, pos: 'CAM' as const } : s))
    expect(shapeLabel(f)).toBe('4-5-1')
  })
})

describe('small-sided formats', () => {
  it('7- and 9-a-side presets have the right size, one keeper, unique ids and names', () => {
    for (const [list, n] of [[FORMATIONS_7, 7], [FORMATIONS_9, 9]] as const) {
      for (const f of list) {
        expect(f.slots, f.id).toHaveLength(n)
        expect(f.slots.filter((s) => s.pos === 'GK')).toHaveLength(1)
        expect(new Set(f.slots.map((s) => s.id)).size).toBe(n)
      }
    }
    expect(new Set(FORMATIONS.map((f) => f.id)).size).toBe(FORMATIONS.length)
  })
  it('auto-pick fills a 7-a-side team with a keeper in goal', () => {
    const { players } = demoData()
    const f = FORMATIONS_7[0]
    const r = autoPick(f, players)
    expect(Object.values(r.assignments).filter(Boolean)).toHaveLength(7)
    expect(players.find((p) => p.id === r.assignments.GK1)!.positions[0]).toBe('GK')
    expect(r.bench).toHaveLength(players.length - 7)
  })
})
