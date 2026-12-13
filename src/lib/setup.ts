import type { Position } from '../types'

/** Broad roles a new captain can pick without knowing position codes. */
export type RoleKey = 'keeper' | 'defence' | 'midfield' | 'attack'

export const ROLES: { key: RoleKey; label: string; positions: Position[] }[] = [
  { key: 'keeper', label: 'Keeper', positions: ['GK'] },
  { key: 'defence', label: 'Defence', positions: ['CB', 'RB', 'LB'] },
  { key: 'midfield', label: 'Midfield', positions: ['CM', 'CDM', 'CAM', 'RM', 'LM'] },
  { key: 'attack', label: 'Attack', positions: ['ST', 'RW', 'LW'] },
]

/** Positions for the roles picked, in the order they were picked. */
export function positionsFromRoles(roles: RoleKey[]): Position[] {
  const out: Position[] = []
  for (const r of roles) for (const p of ROLES.find((x) => x.key === r)!.positions) if (!out.includes(p)) out.push(p)
  return out
}

const HEADER = /\b(squad|team|list|available|availability|sunday|saturday|kick[- ]?off|vs|match|game|training|subs|starting|line[- ]?up|who's|whos|in for)\b/i

export interface ParsedName { name: string; number?: number }

/**
 * Turn a pasted list (a WhatsApp group, a notes app, a spreadsheet column)
 * into player names. Handles list numbering, bullets, emoji, shirt numbers
 * written before or after the name, and one-line comma-separated lists.
 */
export function parseNames(text: string): ParsedName[] {
  const lines = text.includes('\n') ? text.split(/\r?\n/) : text.split(/[,;]/)
  const out: ParsedName[] = []
  const seen = new Set<string>()
  for (let raw of lines) {
    raw = raw.replace(/^\s*\[[^\]]*\]\s*/, '') // WhatsApp "[13/12/26, 10:01] " prefix
    if (raw.includes(':')) raw = raw.slice(raw.lastIndexOf(':') + 1) // "Dave: Jamie Ford" keeps the message
    if (HEADER.test(raw) || raw.trim().endsWith('?')) continue // "Squad for Sunday", "Who's in?"
    raw = raw.replace(/^\s*[-–•*·>]+\s*/, '') // bullets
    raw = raw.replace(/^\s*\d{1,3}\s*[.)]\s+/, '') // "1. " list numbering
    raw = raw.replace(/[^\p{L}\p{M}\s'’.\-\d#]/gu, ' ') // emoji and symbols
    let number: number | undefined
    let m = raw.match(/^\s*#?(\d{1,2})\s+(.*\p{L}.*)$/u)
    if (m) { number = Number(m[1]); raw = m[2] } else if ((m = raw.match(/^(.*\p{L}.*?)\s*[(#]\s*#?(\d{1,2})\s*\)?\s*$/u)) || (m = raw.match(/^(.*\p{L}.*?)\s+(\d{1,2})\s*$/u))) {
      number = Number(m[2]); raw = m[1]
    }
    const name = raw.replace(/[\d#]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.'’-]+|[\s.'’-]+$/g, '').trim()
    if ((name.match(/\p{L}/gu) ?? []).length < 2) continue
    if (name.split(' ').length > 4) continue // a sentence, not a name
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(number && number > 0 ? { name, number } : { name })
    if (out.length >= 40) break
  }
  return out
}
