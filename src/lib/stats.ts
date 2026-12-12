import type { Match, Player, Position, Result } from '../types'

export function resultOf(m: Pick<Match, 'goalsFor' | 'goalsAgainst'>): Result {
  if (m.goalsFor > m.goalsAgainst) return 'W'
  if (m.goalsFor < m.goalsAgainst) return 'L'
  return 'D'
}

export const POINTS: Record<Result, number> = { W: 3, D: 1, L: 0 }

/** Played matches, oldest first. */
export function playedMatches(matches: Match[]): Match[] {
  return matches
    .filter((m) => m.status === 'played')
    .sort((a, b) => a.date.localeCompare(b.date))
}

export interface Record_ {
  p: number
  w: number
  d: number
  l: number
  gf: number
  ga: number
  pts: number
  ppg: number
}

export function emptyRecord(): Record_ {
  return { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, ppg: 0 }
}

export function addToRecord(r: Record_, m: Match): void {
  const res = resultOf(m)
  r.p++
  if (res === 'W') r.w++
  else if (res === 'D') r.d++
  else r.l++
  r.gf += m.goalsFor
  r.ga += m.goalsAgainst
  r.pts += POINTS[res]
  r.ppg = r.pts / r.p
}

export function teamRecord(matches: Match[]): Record_ {
  const r = emptyRecord()
  for (const m of playedMatches(matches)) addToRecord(r, m)
  return r
}

export function recordsBy(matches: Match[], key: (m: Match) => string): Map<string, Record_> {
  const out = new Map<string, Record_>()
  for (const m of playedMatches(matches)) {
    const k = key(m)
    if (!out.has(k)) out.set(k, emptyRecord())
    addToRecord(out.get(k)!, m)
  }
  return out
}

export const formationRecords = (matches: Match[]) => recordsBy(matches, (m) => m.formationId)
export const opponentRecords = (matches: Match[]) =>
  recordsBy(matches, (m) => m.opponent.trim() || 'Unknown')

export interface PositionLine {
  apps: number
  ratingSum: number
  rated: number
}

export interface PlayerStats {
  playerId: string
  apps: number
  starts: number
  goals: number
  assists: number
  yellows: number
  reds: number
  avgRating: number | null
  /** Last 5 rated games, oldest first. */
  recentRatings: number[]
  byPosition: Partial<Record<Position, PositionLine>>
  mostPlayed: Position | null
  /** Team record in matches this player started. */
  record: Record_
}

export function playerStats(players: Player[], matches: Match[]): Map<string, PlayerStats> {
  const out = new Map<string, PlayerStats>()
  for (const p of players) {
    out.set(p.id, {
      playerId: p.id, apps: 0, starts: 0, goals: 0, assists: 0, yellows: 0, reds: 0,
      avgRating: null, recentRatings: [], byPosition: {}, mostPlayed: null, record: emptyRecord(),
    })
  }
  const ratingAcc = new Map<string, { sum: number; n: number; all: number[] }>()

  for (const m of playedMatches(matches)) {
    for (const s of m.stats) {
      const ps = out.get(s.playerId)
      if (!ps) continue
      const played = s.started || s.pos !== null
      if (!played) continue
      ps.apps++
      if (s.started) {
        ps.starts++
        addToRecord(ps.record, m)
      }
      ps.goals += s.goals
      ps.assists += s.assists
      if (s.yellow) ps.yellows++
      if (s.red) ps.reds++
      if (s.pos) {
        const line = (ps.byPosition[s.pos] ??= { apps: 0, ratingSum: 0, rated: 0 })
        line.apps++
        if (s.rating != null) {
          line.ratingSum += s.rating
          line.rated++
        }
      }
      if (s.rating != null) {
        const acc = ratingAcc.get(s.playerId) ?? { sum: 0, n: 0, all: [] }
        acc.sum += s.rating
        acc.n++
        acc.all.push(s.rating)
        ratingAcc.set(s.playerId, acc)
      }
    }
  }

  for (const ps of out.values()) {
    const acc = ratingAcc.get(ps.playerId)
    if (acc) {
      ps.avgRating = acc.sum / acc.n
      ps.recentRatings = acc.all.slice(-5)
    }
    let best: Position | null = null
    for (const [pos, line] of Object.entries(ps.byPosition) as [Position, PositionLine][]) {
      if (!best || line.apps > ps.byPosition[best]!.apps) best = pos
    }
    ps.mostPlayed = best
  }
  return out
}

export function formString(matches: Match[], n = 5): Result[] {
  return playedMatches(matches).slice(-n).map(resultOf)
}

export function average(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
}
