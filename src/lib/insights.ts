import type { Match, Player } from '../types'
import { asFormation, slotsOf } from './formations'
import { playerFit } from './positions'
import { average, formationRecords, playedMatches, playerStats, resultOf } from './stats'

export interface Insight {
  tone: 'good' | 'warn' | 'info'
  text: string
}

/** Rule-based review of a played match against the team's history. */
export function matchInsights(match: Match, players: Player[], matches: Match[]): Insight[] {
  const out: Insight[] = []
  const byId = new Map(players.map((p) => [p.id, p]))
  const formation = asFormation(slotsOf(match))
  const res = resultOf(match)
  const records = formationRecords(matches)
  const rec = records.get(match.formationId)

  // 1. Result in context of the formation
  if (rec) {
    out.push({
      tone: res === 'W' ? 'good' : res === 'L' ? 'warn' : 'info',
      text: `${formation.name} is now ${rec.w}W ${rec.d}D ${rec.l}L (${rec.ppg.toFixed(2)} points a game, ${rec.gf} scored / ${rec.ga} conceded).`,
    })
  }

  // 2. Clean sheet / leaky defence
  if (match.goalsAgainst === 0) {
    out.push({ tone: 'good', text: 'Clean sheet — keep the same back line if everyone is available.' })
  } else if (match.goalsAgainst >= 3) {
    const others = [...records.entries()].filter(([id, r]) => id !== match.formationId && r.p >= 2)
    const tighter = others.sort((a, b) => a[1].ga / a[1].p - b[1].ga / b[1].p)[0]
    let text = `Conceded ${match.goalsAgainst}.`
    if (tighter && rec && tighter[1].ga / tighter[1].p < rec.ga / rec.p) {
      text += ` ${tighter[0]} has conceded ${(tighter[1].ga / tighter[1].p).toFixed(1)} per game vs ${(rec.ga / rec.p).toFixed(1)} in ${formation.name} — consider it for the next game.`
    }
    out.push({ tone: 'warn', text })
  }

  // 3. Players out of position
  const misfits = formation.slots
    .map((s) => ({ s, p: byId.get(match.lineup[s.id] ?? '') }))
    .filter((x) => x.p && playerFit(x.p, x.s.pos) < 0.65)
  if (misfits.length) {
    out.push({
      tone: 'warn',
      text: `Played out of position: ${misfits.map((x) => `${x.p!.name} (${x.s.pos})`).join(', ')}. Recruit cover or switch shape.`,
    })
  }

  // 4. Standout and struggling performers
  const rated = match.stats.filter((s) => s.rating != null && byId.has(s.playerId))
  if (rated.length) {
    const top = rated.reduce((a, b) => (b.rating! > a.rating! ? b : a))
    out.push({ tone: 'good', text: `Player of the match: ${byId.get(top.playerId)!.name} (${top.rating}/10).` })

    const allStats = playerStats(players, matches)
    for (const s of rated) {
      const ps = allStats.get(s.playerId)
      if (!s.pos || !ps || ps.avgRating == null) continue
      const line = ps.byPosition[s.pos]
      const elsewhere = Object.entries(ps.byPosition)
        .filter(([pos, l]) => pos !== s.pos && l!.rated >= 2)
        .map(([pos, l]) => ({ pos, avg: l!.ratingSum / l!.rated }))
        .sort((a, b) => b.avg - a.avg)[0]
      if (line && line.rated >= 3 && elsewhere && elsewhere.avg - line.ratingSum / line.rated >= 1) {
        out.push({
          tone: 'info',
          text: `${byId.get(s.playerId)!.name} averages ${elsewhere.avg.toFixed(1)} at ${elsewhere.pos} but ${(line.ratingSum / line.rated).toFixed(1)} at ${s.pos}.`,
        })
      }
    }
  } else {
    out.push({ tone: 'info', text: 'Add player ratings — auto-pick uses them to weigh form.' })
  }

  // 5. Scorers
  const scorers = match.stats.filter((s) => s.goals > 0 && byId.has(s.playerId))
  if (scorers.length) {
    out.push({
      tone: 'info',
      text: `Goals: ${scorers.map((s) => `${byId.get(s.playerId)!.name}${s.goals > 1 ? ` ×${s.goals}` : ''}`).join(', ')}.`,
    })
  }
  const unaccounted = match.goalsFor - match.stats.reduce((a, s) => a + s.goals, 0)
  if (unaccounted > 0) out.push({ tone: 'info', text: `${unaccounted} goal(s) have no scorer recorded.` })

  // 6. Better-performing shape
  const best = [...records.entries()]
    .filter(([, r]) => r.p >= 3)
    .sort((a, b) => b[1].ppg - a[1].ppg)[0]
  if (best && rec && best[0] !== match.formationId && best[1].ppg - rec.ppg >= 0.5) {
    out.push({
      tone: 'info',
      text: `${best[0]} is your best shape so far (${best[1].ppg.toFixed(2)} points a game over ${best[1].p} games).`,
    })
  }

  return out
}

/** Short team-level notes for the dashboard. */
export function teamTrends(matches: Match[]): Insight[] {
  const played = playedMatches(matches)
  if (played.length < 3) return []
  const out: Insight[] = []
  const last3 = played.slice(-3)
  const gaRecent = average(last3.map((m) => m.goalsAgainst))!
  const gaAll = average(played.map((m) => m.goalsAgainst))!
  const gfRecent = average(last3.map((m) => m.goalsFor))!
  const gfAll = average(played.map((m) => m.goalsFor))!
  if (gaRecent - gaAll >= 0.75)
    out.push({ tone: 'warn', text: `Conceding more lately: ${gaRecent.toFixed(1)}/game in last 3 vs ${gaAll.toFixed(1)} overall.` })
  if (gaAll - gaRecent >= 0.75)
    out.push({ tone: 'good', text: `Defence tightening: ${gaRecent.toFixed(1)}/game conceded in last 3.` })
  if (gfRecent - gfAll >= 0.75)
    out.push({ tone: 'good', text: `Attack firing: ${gfRecent.toFixed(1)} goals/game in last 3.` })
  if (gfAll - gfRecent >= 0.75)
    out.push({ tone: 'warn', text: `Goals drying up: ${gfRecent.toFixed(1)}/game in last 3 vs ${gfAll.toFixed(1)} overall.` })

  const shapes = [...formationRecords(matches).entries()].filter(([, r]) => r.p >= 3).sort((a, b) => b[1].ppg - a[1].ppg)
  if (shapes.length >= 2) {
    const [best, worst] = [shapes[0], shapes[shapes.length - 1]]
    out.push({ tone: 'info', text: `${best[0]} is your best shape: ${best[1].ppg.toFixed(2)} points a game over ${best[1].p} games, against ${worst[1].ppg.toFixed(2)} in ${worst[0]}.` })
  }

  let streak = 0
  for (let i = played.length - 1; i >= 0 && resultOf(played[i]) !== 'L'; i--) streak++
  if (streak >= 3) out.push({ tone: 'good', text: `Unbeaten in ${streak}.` })
  return out
}
