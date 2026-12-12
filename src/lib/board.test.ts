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

import { lineupText, matchHeading, whatsappLink } from './share'
import { getFormation as gf } from './formations'

describe('share text', () => {
  it('writes the team line by line for WhatsApp', () => {
    const f = gf('2-3-1', 7)
    const players = f.slots.map((s, i) => ({ id: `p${i}`, name: `Player ${s.pos}${i}`, number: i + 1, positions: [s.pos], rating: 6, foot: 'R' as const, active: true }))
    const assignments = Object.fromEntries(f.slots.map((s, i) => [s.id, `p${i}`]))
    const sub = { ...players[0], id: 'sub', name: 'Sam Sub', number: 12 }
    const text = lineupText({ teamName: 'Old Boys', heading: matchHeading('2026-12-13', 'Kings Arms', 'A'), formation: '2-3-1', slots: f.slots, assignments, players, subs: [sub], unavailable: [] })
    const lines = text.split('\n')
    expect(lines[0]).toBe('*Old Boys*')
    expect(lines[1]).toMatch(/13 Dec, away at Kings Arms$/)
    expect(lines[2]).toBe('Formation: *2-3-1*')
    expect(text).toMatch(/^Keeper: 1 Player GK0$/m)
    expect(text.match(/^Defence: (.*)$/m)![1].split(', ')).toHaveLength(2)
    expect(text.match(/^Midfield: (.*)$/m)![1].split(', ')).toHaveLength(3)
    expect(text).toMatch(/^Subs: 12 Sam Sub$/m)
    expect(text).not.toMatch(/Not available/)
    expect(whatsappLink(text)).toMatch(/^https:\/\/wa\.me\/\?text=\*Old%20Boys\*%0A/)
  })
  it('falls back to a date heading without an opponent', () => {
    expect(matchHeading('2026-12-13')).toMatch(/^Team for Sun 13 Dec$/)
  })
})

import { QUICK_PICK, guideFor } from './guide'
import { formationsFor } from './formations'

describe('formation guide', () => {
  it('explains every preset, with key roles that exist on its board', () => {
    for (const f of FORMATIONS) {
      const g = guideFor(f.id)
      expect(g, f.id).toBeTruthy()
      const ids = new Set(f.slots.map((s) => s.id))
      for (const k of g!.key) for (const s of k.slots) expect(ids.has(s), `${f.id} ${s}`).toBe(true)
      expect(g!.chooseWhen.length).toBeGreaterThan(0)
    }
  })
  it('quick picks only name formations of that format', () => {
    for (const fmt of [7, 9, 11] as const) {
      const ids = new Set(formationsFor(fmt).map((f) => f.id))
      for (const q of QUICK_PICK[fmt]) for (const p of q.pick) expect(ids.has(p), `${fmt} ${p}`).toBe(true)
    }
  })
})

import { arrowAt, arrowGeometry, simplifyStroke, strokeLength } from './arrows'

describe('arrows', () => {
  it('straightens a wobbly straight stroke to two points', () => {
    const pts = Array.from({ length: 30 }, (_, i) => ({ x: 20 + i, y: 30 + i + (i % 2 ? 0.3 : -0.3) }))
    expect(simplifyStroke(pts)).toHaveLength(2)
  })
  it('keeps the bend of a curved run', () => {
    const pts = Array.from({ length: 40 }, (_, i) => { const t = (i / 39) * Math.PI; return { x: 50 + 20 * Math.cos(t), y: 40 + 20 * Math.sin(t) } })
    const s = simplifyStroke(pts)
    expect(s.length).toBeGreaterThan(3)
    expect(s[0]).toEqual({ x: 70, y: 40 })
    expect(strokeLength(s)).toBeGreaterThan(35)
  })
  it('builds a line and a head, and finds an arrow by tap', () => {
    const g = arrowGeometry([{ x: 10, y: 10 }, { x: 10, y: 60 }])
    expect(g.line.startsWith('M6.80 94.50L')).toBe(true)
    expect(g.head).toMatch(/^M6\.80 42\.00L.*Z$/)
    const a = { id: 'a', kind: 'run' as const, color: 'yellow' as const, points: [{ x: 10, y: 10 }, { x: 10, y: 60 }] }
    expect(arrowAt([a], { x: 11, y: 35 })?.id).toBe('a')
    expect(arrowAt([a], { x: 40, y: 35 })).toBeUndefined()
  })
})
