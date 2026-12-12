import { describe, expect, it } from 'vitest'
import { FORMATIONS, inferPosition, shapeLabel } from './formations'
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
    const f = FORMATIONS[0].slots.map((s) => (s.id === 'ST2' ? { ...s, pos: 'CAM' as const } : s))
    expect(shapeLabel(f)).toBe('4-5-1')
  })
})
