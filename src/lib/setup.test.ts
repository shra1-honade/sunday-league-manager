import { describe, expect, it } from 'vitest'
import { parseNames, positionsFromRoles } from './setup'

describe('parseNames', () => {
  it('reads a numbered group-chat list with emoji and shirt numbers', () => {
    const got = parseNames('[13/12/26, 09:58] Dave: Squad for Sunday 👇\nWho’s in for Sunday?\n1. Dave Morris 🧤\n2) Liam Carter (2)\n- Josh Patel #5\n• 9 Jamie Ford\n\nKieran O’Neill ⚽⚽\n[13/12/26, 10:01] Tom Reid')
    expect(got).toEqual([
      { name: 'Dave Morris' },
      { name: 'Liam Carter', number: 2 },
      { name: 'Josh Patel', number: 5 },
      { name: 'Jamie Ford', number: 9 },
      { name: 'Kieran O’Neill' },
      { name: 'Tom Reid' },
    ])
  })
  it('skips chat sentences and keeps names sent as messages', () => {
    expect(parseNames('[13/12/26, 10:02] Liam: I can play but might be late\n[13/12/26, 10:03] Josh: Josh Patel\nSam\n12. Aaron Lee Smith ⚽ 4')).toEqual([{ name: 'Josh Patel' }, { name: 'Sam' }, { name: 'Aaron Lee Smith', number: 4 }])
  })
  it('splits a one-line comma list, drops blanks and repeats', () => {
    expect(parseNames('Ali, Ben Cole, ali , , 7')).toEqual([{ name: 'Ali' }, { name: 'Ben Cole' }])
  })
  it('keeps accented and hyphenated names', () => {
    expect(parseNames('José Núñez-Smith\nZoë')).toEqual([{ name: 'José Núñez-Smith' }, { name: 'Zoë' }])
  })
})

describe('positionsFromRoles', () => {
  it('lists positions in the order roles were picked, without repeats', () => {
    expect(positionsFromRoles(['attack', 'midfield'])).toEqual(['ST', 'RW', 'LW', 'CM', 'CDM', 'CAM', 'RM', 'LM'])
    expect(positionsFromRoles([])).toEqual([])
  })
})
