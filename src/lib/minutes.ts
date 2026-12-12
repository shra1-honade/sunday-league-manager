import type { Match, Player } from '../types'

/** Match length in minutes; older matches without one count as 90. */
export const matchLength = (m: Match) => m.length ?? 90

/**
 * Minutes each squad member played, from the substitutions logged.
 * null means they came on but nobody logged when.
 */
export function minutesPlayed(m: Match): Map<string, number | null> {
  const len = matchLength(m)
  const subs = [...(m.subs ?? [])].sort((a, b) => a.minute - b.minute)
  const out = new Map<string, number | null>()
  for (const s of m.stats) {
    const on = s.started || s.pos !== null
    if (!on) { out.set(s.playerId, 0); continue }
    const offAt = subs.find((e) => e.off === s.playerId)?.minute
    if (s.started) { out.set(s.playerId, Math.max(0, Math.min(len, offAt ?? len))); continue }
    const onAt = subs.find((e) => e.on === s.playerId)?.minute
    if (onAt == null) { out.set(s.playerId, null); continue }
    const until = subs.find((e) => e.off === s.playerId && e.minute > onAt)?.minute ?? len
    out.set(s.playerId, Math.max(0, Math.min(len, until) - onAt))
  }
  return out
}

export interface GameTime {
  minutes: number
  /** Minutes of the games they were in the squad for. */
  possible: number
  /** Share of possible minutes, 0–1 (null if no games yet). */
  share: number | null
  /** Games where they came on but the minute wasn't logged. */
  unknown: number
}

/** Season game time per player, from played matches. */
export function seasonMinutes(players: Player[], matches: Match[]): Map<string, GameTime> {
  const res = new Map<string, GameTime>(players.map((p) => [p.id, { minutes: 0, possible: 0, share: null, unknown: 0 }]))
  for (const m of matches) {
    if (m.status !== 'played') continue
    const mins = minutesPlayed(m)
    for (const [id, v] of mins) {
      const g = res.get(id)
      if (!g) continue
      g.possible += matchLength(m)
      if (v == null) g.unknown++
      else g.minutes += v
    }
  }
  for (const g of res.values()) g.share = g.possible ? g.minutes / g.possible : null
  return res
}
