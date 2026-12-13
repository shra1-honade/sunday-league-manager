import { ArrowLeft, Minus, Plus, Share2, Shirt, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Board } from '../components/Board'
import { confirmDialog } from '../components/Confirm'
import { MatchPlanCard } from '../components/MatchPlan'
import { PhaseTabs } from '../components/PhaseTabs'
import { ShareSheet } from '../components/ShareSheet'
import { Button, Empty, Field, InsightList, Panel, Segmented, Stepper, fmtDate, resultWord } from '../components/ui'
import { slotsOf } from '../lib/formations'
import { matchInsights } from '../lib/insights'
import { matchLength, minutesPlayed } from '../lib/minutes'
import { phaseSlots } from '../lib/phases'
import { matchHeading, type SheetInput } from '../lib/share'
import { resultOf } from '../lib/stats'
import { draftFromMatch, useStore } from '../store'
import { POSITIONS, type Match, type PlayerMatchStat, type Position } from '../types'

function CardToggle({ color, on, disabled, onChange, label }: { color: 'yellow' | 'red'; on: boolean; disabled?: boolean; onChange: (v: boolean) => void; label: string }) {
  const fill = color === 'yellow' ? 'bg-[#f5c518] border-[#c99c00]' : 'bg-loss border-[#8f241b]'
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className="flex h-10 w-8 items-center justify-center rounded-md disabled:opacity-30"
    >
      <span className={`block h-6 w-[17px] rotate-[-8deg] rounded-[3px] border-2 transition-all duration-150 ${on ? `${fill} shadow-sm` : 'border-dashed border-line bg-paper'}`} />
    </button>
  )
}

export default function MatchDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { matches, players, upsertMatch, removeMatch, setDraft } = useStore()
  const match = matches.find((m) => m.id === id)
  const [addId, setAddId] = useState('')
  const [sharing, setSharing] = useState(false)
  const [phaseId, setPhaseId] = useState<string | null>(null)
  const teamName = useStore((s) => s.teamName)

  const insights = useMemo(
    () => (match && match.status === 'played' ? matchInsights(match, players, matches) : []),
    [match, players, matches],
  )

  const sheet = useMemo<SheetInput | null>(() => {
    if (!sharing || !match) return null
    const byId = new Map(players.map((p) => [p.id, p]))
    const pick = (ids: string[]) => ids.map((i) => byId.get(i)).filter((p): p is NonNullable<typeof p> => !!p).sort((a, b) => (a.number ?? 99) - (b.number ?? 99))
    return {
      teamName: teamName || 'Our team',
      heading: matchHeading(match.date, match.opponent, match.venue),
      formation: match.formationId,
      slots: slotsOf(match),
      assignments: match.lineup,
      arrows: match.arrows ?? [],
      opponents: match.opponents,
      ball: match.ball,
      labels: match.labels,
      phases: match.phases,
      roles: match.roles,
      subPlan: match.subs,
      players,
      subs: pick(match.bench),
      unavailable: [],
    }
  }, [sharing, match, players, teamName])

  if (!match) {
    return <Empty title="This match isn’t here" action={<Link to="/matches"><Button>Back to matches</Button></Link>}>It may have been deleted on another device.</Empty>
  }

  const slots = slotsOf(match)
  const byId = new Map(players.map((p) => [p.id, p]))
  const update = (patch: Partial<Match>) => upsertMatch({ ...match, ...patch })
  const updateStat = (pid: string, patch: Partial<PlayerMatchStat>) =>
    update({ stats: match.stats.map((s) => (s.playerId === pid ? { ...s, ...patch } : s)) })
  const notInSquad = players.filter((p) => !match.stats.some((s) => s.playerId === p.id))
  const played = match.status === 'played'
  const res = resultOf(match)
  const scorerGoals = match.stats.reduce((a, s) => a + s.goals, 0)
  const mins = minutesPlayed(match)
  const len = matchLength(match)
  const squad = match.stats.map((s) => byId.get(s.playerId)).filter((p): p is NonNullable<typeof p> => !!p)
  const starterPlayers = match.stats.filter((s) => s.started).map((s) => byId.get(s.playerId)).filter((p): p is NonNullable<typeof p> => !!p)
  const benchPlayers = match.stats.filter((s) => !s.started).map((s) => byId.get(s.playerId)).filter((p): p is NonNullable<typeof p> => !!p)
  const phase = match.phases?.find((p) => p.id === phaseId)
  function setSubs(subs: NonNullable<Match['subs']>) {
    // anyone brought on counts as having played, in the position of the player they replaced
    const posOf = (id: string | null) => match!.stats.find((s) => s.playerId === id)?.pos ?? null
    const stats = match!.stats.map((s) => {
      const e = subs.find((x) => x.on === s.playerId)
      if (!e || s.started || s.pos) return s
      return { ...s, pos: posOf(e.off) ?? byId.get(s.playerId)?.positions[0] ?? 'CM' }
    })
    update({ subs, stats })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link to="/matches" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-semibold text-kit hover:bg-kit-wash">
          <ArrowLeft size={18} /> Matches
        </Link>
        <div className="flex gap-1">
          <Button size="sm" variant="quiet" onClick={() => { setDraft(draftFromMatch(match, slots)); navigate('/tactics') }}>
            <Shirt size={16} /> Edit team on board
          </Button>
          <Button size="sm" variant="quiet" className="!text-loss hover:!bg-loss/5" aria-label="Delete match"
            onClick={() => confirmDialog('Delete this match and everyone’s stats from it?', { ok: 'Delete match', danger: true }).then((ok) => { if (ok) { removeMatch(match.id); navigate('/matches') } })}>
            <Trash2 size={16} />
          </Button>
        </div>
      </div>

      <div>
        <h1 className="text-3xl leading-tight">{match.venue === 'H' ? 'Home to' : 'Away at'} {match.opponent || 'opponent to confirm'}</h1>
        <p className="mt-1 text-muted">
          {fmtDate(match.date, { weekday: 'long', day: 'numeric', month: 'long' })}, {match.formationId}
          {played && <>, <span className={`font-semibold ${res === 'W' ? 'text-win' : res === 'L' ? 'text-loss' : 'text-ink'}`}>{res ? { W: 'won', D: 'drew', L: 'lost' }[res] : ''} {match.goalsFor}–{match.goalsAgainst}</span></>}
        </p>
      </div>

      {/* Scoreboard */}
      <section className="rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Status" value={match.status} options={[['planned', 'Planned'], ['played', 'Played']]} onChange={(status) => update({ status })} />
          <Segmented label="Venue" value={match.venue} options={[['H', 'Home'], ['A', 'Away']]} onChange={(venue) => update({ venue })} />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
          <Field label="Opponent" htmlFor="opp"><input id="opp" value={match.opponent} placeholder="Who are you playing?" onChange={(e) => update({ opponent: e.target.value })} /></Field>
          <Field label="Date" htmlFor="date"><input id="date" type="date" value={match.date} onChange={(e) => update({ date: e.target.value })} /></Field>
        </div>

        {played ? (
          <div className="mt-6">
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
              <ScoreSide label="Us" value={match.goalsFor} onChange={(goalsFor) => update({ goalsFor })} />
              <span className="pt-8 font-cond text-4xl font-bold text-line">–</span>
              <ScoreSide label={match.opponent || 'Them'} value={match.goalsAgainst} onChange={(goalsAgainst) => update({ goalsAgainst })} />
            </div>
            <p className="mt-4 text-center text-lg font-semibold">
              <span className={res === 'W' ? 'text-win' : res === 'L' ? 'text-loss' : 'text-muted'}>{resultWord(res)}</span>
              <span className="text-muted"> in a {match.formationId}, {fmtDate(match.date)}</span>
            </p>
          </div>
        ) : (
          <p className="mt-5 rounded-xl bg-chalk px-4 py-3 text-muted">After the game, switch to <strong className="text-ink">Played</strong> to enter the score and how everyone did.</p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <Panel flush title="Players" action={played && scorerGoals !== match.goalsFor ? <span className="text-sm font-medium text-bib">{scorerGoals} of {match.goalsFor} goals have a scorer</span> : undefined}>
          <ul className="divide-y divide-line border-t border-line">
            {match.stats.map((s) => {
              const p = byId.get(s.playerId)
              const on = s.started || s.pos !== null
              return (
                <li key={s.playerId} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5 2xl:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto] ${on ? '' : 'bg-chalk/60'}`}>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="w-6 text-right font-cond text-lg font-bold text-muted">{p?.number}</span>
                    <div className="min-w-0">
                      <div className={`truncate font-semibold ${on ? '' : 'text-muted'}`}>{p?.name ?? 'Former player'}</div>
                      <div className="text-xs text-muted">
                        {s.started ? 'Started' : on ? 'Came on' : 'Sub, didn’t play'}
                        {played && on && (mins.get(s.playerId) != null ? `, ${mins.get(s.playerId)} min` : ', add the minute below')}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 justify-self-end">
                    {!s.started && (
                      <label className="flex min-h-10 items-center gap-2 text-sm text-ink">
                        <input type="checkbox" checked={on} onChange={(e) => updateStat(s.playerId, { pos: e.target.checked ? (p?.positions[0] ?? 'CM') : null })} />
                        <span className="hidden sm:inline">Played</span>
                      </label>
                    )}
                    <select aria-label={`${p?.name} position`} value={s.pos ?? ''} disabled={!on} onChange={(e) => updateStat(s.playerId, { pos: (e.target.value || null) as Position | null })} className="!w-[78px] !px-2 font-cond font-bold">
                      {!on && <option value="">–</option>}
                      {POSITIONS.map((pos) => <option key={pos}>{pos}</option>)}
                    </select>
                  </div>
                  {played && on && (
                    <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-2 2xl:col-span-3 2xl:justify-self-end">
                      <span className="flex items-center gap-1.5 text-sm text-muted">Goals <Stepper label="goals" value={s.goals} onChange={(goals) => updateStat(s.playerId, { goals })} /></span>
                      <span className="flex items-center gap-1.5 text-sm text-muted">Assists <Stepper label="assists" value={s.assists} onChange={(assists) => updateStat(s.playerId, { assists })} /></span>
                      <select aria-label={`${p?.name} rating`} value={s.rating ?? ''} onChange={(e) => updateStat(s.playerId, { rating: e.target.value ? Number(e.target.value) : undefined })} className="!w-[96px]">
                        <option value="">Rate…</option>
                        {Array.from({ length: 10 }, (_, i) => 10 - i).map((r) => <option key={r} value={r}>{r} / 10</option>)}
                      </select>
                      <span className="flex">
                        <CardToggle color="yellow" label="Yellow card" on={!!s.yellow} onChange={(yellow) => updateStat(s.playerId, { yellow })} />
                        <CardToggle color="red" label="Red card" on={!!s.red} onChange={(red) => updateStat(s.playerId, { red })} />
                      </span>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {notInSquad.length > 0 && (
            <div className="flex gap-2 border-t border-line px-4 py-3 sm:px-5">
              <select aria-label="Add a player who turned up late" value={addId} onChange={(e) => setAddId(e.target.value)}>
                <option value="">Add a late arrival…</option>
                {notInSquad.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Button disabled={!addId} onClick={() => { update({ stats: [...match.stats, { playerId: addId, pos: null, started: false, goals: 0, assists: 0 }] }); setAddId('') }}>Add</Button>
            </div>
          )}
        </Panel>

        <Panel className={played ? '' : 'order-first lg:order-none'} title="Starting line-up" action={
          <Button size="sm" variant="quiet" onClick={() => setSharing((v) => !v)} aria-expanded={sharing}><Share2 size={16} /> Share team</Button>
        }>
          <PhaseTabs phases={match.phases ?? []} active={phase?.id ?? null} onSelect={setPhaseId} />
          <Board slots={phaseSlots(slots, phase)} assignments={match.lineup} players={players} size="sm" scene={phase ?? match} captainId={match.roles?.captain} />
          {sheet && <div className="mt-4"><ShareSheet sheet={sheet} onClose={() => setSharing(false)} /></div>}
        </Panel>
      </div>

      <MatchPlanCard roles={match.roles ?? {}} onRoles={(roles) => update({ roles })} roleOptions={squad}
        subs={match.subs ?? []} onSubs={setSubs} starters={starterPlayers} bench={benchPlayers} length={len} byId={byId}
        onLength={(length) => update({ length })}
        subsEmpty={played ? 'Log who came on and when, and everyone’s minutes are worked out for you.' : 'Plan who comes on and when.'} />

      <div className={`grid gap-6 md:items-start ${played ? 'md:grid-cols-2' : ''}`}>
        {played && (
          <Panel title="How it went">
            <InsightList items={insights} />
          </Panel>
        )}
        <Panel title="Your notes">
          <div className="space-y-3">
            {([
              ['whatWorked', 'What worked'],
              ['toImprove', 'What to work on'],
              ['notes', 'Anything else (pitch, ref, weather)'],
            ] as const).map(([key, label]) => (
              <Field key={key} label={label} htmlFor={key}>
                <textarea id={key} rows={2} value={match[key]} onChange={(e) => update({ [key]: e.target.value })} />
              </Field>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}

function ScoreSide({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <span className="max-w-full truncate text-sm font-semibold text-muted">{label}</span>
      <span className="font-cond text-6xl font-bold leading-none sm:text-7xl" aria-live="polite">{value}</span>
      <div className="mt-1 flex gap-2">
        <button type="button" aria-label={`${label}: one goal fewer`} disabled={value <= 0} onClick={() => onChange(value - 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-muted hover:bg-chalk disabled:opacity-30"><Minus size={20} /></button>
        <button type="button" aria-label={`${label}: one more goal`} onClick={() => onChange(value + 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-kit/40 text-kit hover:bg-kit-wash"><Plus size={20} /></button>
      </div>
    </div>
  )
}
