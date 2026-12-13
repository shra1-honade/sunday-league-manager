import { BookOpen, ChevronDown, Sparkles, RotateCcw, Share2, Trash2, Wand2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Board } from '../components/Board'
import { MatchPlanCard } from '../components/MatchPlan'
import { Sheet } from '../components/Sheet'
import { BOARD_TIP_KEY } from './Setup'
import { PhaseTabs } from '../components/PhaseTabs'
import { FormationDiagram } from '../components/FormationDiagram'
import { ShareSheet } from '../components/ShareSheet'
import { Button, Empty, Field, Panel, Segmented } from '../components/ui'
import { asFormation, formatLabel, formationsFor, getFormation, presetOf, shapeLabel, slotsOf } from '../lib/formations'
import { guideFor } from '../lib/guide'
import { POSITION_LABEL } from '../lib/positions'
import { Tags } from './Guide'
import { matchHeading, type SheetInput } from '../lib/share'
import { seasonMinutes } from '../lib/minutes'
import { createPhase, phaseSlots } from '../lib/phases'
import { autoPick, evaluate, reshape, suggestFormations } from '../lib/lineup'
import { playerStats } from '../lib/stats'
import { defaultLength, useStore } from '../store'
import { FORMATS, type Assignments, type Format, type Phase, type PhaseKind, type Scene, type Slot } from '../types'

export default function Tactics() {
  const { players, matches, draft, setDraft, saveDraftAsMatch, setFormat } = useStore()
  const format: Format = useStore((s) => s.format) ?? 11
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [sharing, setSharing] = useState(false)
  const teamName = useStore((s) => s.teamName)
  const [picking, setPicking] = useState(false)
  const [tip, setTip] = useState(() => { try { return localStorage.getItem(BOARD_TIP_KEY) === 'show' } catch { return false } })
  const dismissTip = () => { setTip(false); try { localStorage.setItem(BOARD_TIP_KEY, 'done') } catch { /* private mode */ } }
  const [squadOpen, setSquadOpen] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches)
  const [info, setInfo] = useState({ date: nextSunday(), opponent: '', venue: 'H' as 'H' | 'A' })

  const slots = slotsOf(draft)
  const formation = asFormation(slots)
  const preset = presetOf(slots)
  const stats = useMemo(() => playerStats(players, matches), [players, matches])
  const active = players.filter((p) => p.active)
  const available = active.filter((p) => !draft.unavailable.includes(p.id))
  const onBoard = new Set(Object.values(draft.assignments).filter(Boolean) as string[])
  const bench = available.filter((p) => !onBoard.has(p.id)).sort((a, b) => (a.number ?? 99) - (b.number ?? 99))
  const suggestions = useMemo(() => suggestFormations(available, players, matches, format), [available, players, matches, format])
  const { strength, avgFit } = evaluate(formation, draft.assignments, players, stats)
  const filled = slots.filter((s) => draft.assignments[s.id]).length

  const sheet = useMemo<SheetInput | null>(() => {
    if (!sharing) return null
    const today = new Date().toLocaleDateString('en-CA')
    const next = matches.filter((m) => m.status === 'planned' && m.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]
    const byId = new Map(players.map((p) => [p.id, p]))
    return {
      teamName: teamName || 'Our team',
      heading: next ? matchHeading(next.date, next.opponent, next.venue) : matchHeading(nextSunday()),
      formation: preset?.name ?? shapeLabel(slots),
      slots,
      assignments: draft.assignments,
      arrows: draft.arrows ?? [],
      players,
      subs: bench,
      roles: draft.roles,
      subPlan: draft.subPlan,
      opponents: draft.opponents,
      ball: draft.ball,
      labels: draft.labels,
      phases: draft.phases,
      unavailable: draft.unavailable.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => !!p && p.active),
    }
  }, [sharing, draft, players, matches, teamName])

  const update = (shape: Slot[], assignments: Assignments) => { setNotice(''); setDraft({ shape, assignments }) }

  // ---- extra boards (phases and set pieces) ----
  const [phaseId, setPhaseId] = useState<string | null>(null)
  const phases = draft.phases ?? []
  const phase = phases.find((p) => p.id === phaseId)
  const boardSlots = phaseSlots(slots, phase)
  const scene: Scene = phase ?? { arrows: draft.arrows, opponents: draft.opponents, ball: draft.ball, labels: draft.labels }
  const setPhase = (id: string, patch: Partial<Phase>) => setDraft({ phases: phases.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  function updateInPhase(next: Slot[], assignments: Assignments) {
    setNotice('')
    const known = new Set(slots.map((s) => s.id))
    const added = next.filter((s) => !known.has(s.id))
    const positions = Object.fromEntries(next.map((s) => [s.id, { x: s.x, y: s.y }]))
    setDraft({
      shape: added.length ? [...slots, ...added] : slots,
      assignments,
      phases: phases.map((p) => (p.id === phase!.id ? { ...p, positions } : p)),
    })
  }
  const onScene = (sc: Scene) => (phase ? setPhase(phase.id, sc) : setDraft({ arrows: sc.arrows, opponents: sc.opponents, ball: sc.ball, labels: sc.labels }))
  function addPhase(kind: PhaseKind) {
    const ph = createPhase(kind, slots, draft.assignments, draft.roles)
    setDraft({ phases: [...phases, ph] })
    setPhaseId(ph.id)
  }
  function resetPhase(id: string) {
    const ph = phases.find((p) => p.id === id)
    if (!ph) return
    const fresh = createPhase(ph.kind, slots, draft.assignments, draft.roles)
    setPhase(id, { positions: fresh.positions, ball: ph.ball ?? fresh.ball })
  }

  // ---- match plan ----
  const roles = draft.roles ?? {}
  const subPlan = draft.subPlan ?? []
  const byIdP = new Map(players.map((p) => [p.id, p]))
  const starters = slots.map((s) => byIdP.get(draft.assignments[s.id] ?? '')).filter((p): p is NonNullable<typeof p> => !!p)
  const gameTime = useMemo(() => seasonMinutes(players, matches), [players, matches])

  function changeFormat(f: Format) {
    setFormat(f)
    usePreset(formationsFor(f)[0].id)
  }

  function usePreset(id: string) {
    const to = getFormation(id)
    const hasXI = Object.values(draft.assignments).some(Boolean)
    const r = hasXI ? reshape(to, draft.assignments, available, stats) : { assignments: {} }
    setDraft({ formationId: id, shape: to.slots, assignments: r.assignments })
  }

  // "Try it on the board" from the guide
  const [params, setParams] = useSearchParams()
  const tryId = params.get('try')
  useEffect(() => {
    if (!tryId) return
    usePreset(tryId)
    setParams({}, { replace: true })
  }, [tryId])

  function toggleAvailable(id: string) {
    const unavailable = draft.unavailable.includes(id) ? draft.unavailable.filter((x) => x !== id) : [...draft.unavailable, id]
    const assignments = Object.fromEntries(Object.entries(draft.assignments).map(([k, v]) => [k, unavailable.includes(v ?? '') ? null : v]))
    setDraft({ unavailable, assignments })
  }

  function save() {
    const id = saveDraftAsMatch({ ...info, opponent: info.opponent.trim() || 'Opponent to confirm' })
    navigate(`/matches/${id}`)
  }

  if (players.length === 0) {
    return (
      <Empty title="No players on the books yet" action={<Link to="/squad"><Button variant="primary">Add your squad</Button></Link>}>
        Add players with their positions and they’ll appear here as magnets to move around the board.
      </Empty>
    )
  }

  const best = suggestions[0]?.formation.id
  const fitOf = new Map(suggestions.map((sg) => [sg.formation.id, sg.pick.avgFit]))

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div className="min-w-0">
        <div className="board-col mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl leading-none">Team sheet</h1>
            <p className="mt-1 text-sm text-muted">
              {filled} of {format} picked, positions fit {Math.round(avgFit * 100)}%
              <span className="sr-only">, strength {Math.round(strength * 100)}</span>
            </p>
          </div>
          <button type="button" onClick={() => setPicking(true)} aria-label={`Formation: ${formation.name}, ${formatLabel(format)}. Change`}
            className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl border border-line bg-paper py-1 pl-3 pr-2 text-left hover:border-ink/30">
            <span>
              <span className="block text-xs font-semibold text-muted">{formatLabel(format)}</span>
              <span className="block font-cond text-xl font-bold leading-none">{preset ? formation.name : 'Own shape'}</span>
            </span>
            <ChevronDown size={18} className="text-muted" />
          </button>
        </div>

        {tip && (
          <div role="status" className="board-col mb-3 flex items-start gap-3 rounded-xl border border-kit/25 bg-kit-wash px-4 py-3">
            <Sparkles size={20} className="mt-0.5 shrink-0 text-kit" aria-hidden />
            <div className="min-w-0 flex-1 text-[15px] text-kit-deep">
              <p className="font-semibold text-ink">Here’s your team, picked from where everyone plays.</p>
              <p className="mt-0.5">Drag a player to move them, or drop one on another to swap. When you’re happy, save it for a match or share it with the group.</p>
            </div>
            <button type="button" onClick={dismissTip} className="-mr-1 min-h-9 shrink-0 rounded-lg px-2 text-sm font-semibold text-kit hover:bg-paper">Got it</button>
          </div>
        )}

        <div className="-mx-2 sm:mx-0">
        <Board
          slots={boardSlots}
          assignments={draft.assignments}
          players={players}
          bench={bench}
          maxPlayers={format}
          onChange={phase ? updateInPhase : update}
          onNotice={setNotice}
          scene={scene}
          onSceneChange={onScene}
          captainId={roles.captain}
          header={
            <PhaseTabs phases={phases} active={phase?.id ?? null} onSelect={setPhaseId} onAdd={addPhase} onReset={resetPhase}
              onRename={(id, name) => setPhase(id, { name })}
              onDelete={(id) => { setDraft({ phases: phases.filter((p) => p.id !== id) }); setPhaseId(null) }} />
          }
        />
        </div>
        <p className="board-col mt-2 text-sm text-muted empty:hidden" aria-live="polite">{notice}</p>

        <div className="board-col mt-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            {filled < slots.length && filled > 0 ? (
              <Button onClick={() => setDraft({ assignments: autoPick(formation, available, stats, draft.assignments).assignments })}><Wand2 size={18} /> Fill gaps</Button>
            ) : (
              <Button onClick={() => setDraft({ assignments: autoPick(formation, available, stats).assignments })}><Wand2 size={18} /> Pick best {format === 11 ? 'XI' : 'team'}</Button>
            )}
            <Button variant="quiet" onClick={() => (phase ? resetPhase(phase.id) : usePreset(draft.formationId))} title="Put magnets back in the formation's places">
              <RotateCcw size={17} /> Tidy up
            </Button>
            <Button variant="quiet" onClick={() => setDraft({ assignments: {} })} disabled={filled === 0}>
              <Trash2 size={17} /> Clear
            </Button>
          </div>
          {!saving ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="primary" disabled={filled === 0} onClick={() => setSaving(true)}>Save for a match</Button>
              <Button disabled={filled === 0} onClick={() => setSharing((v) => !v)} aria-expanded={sharing}>
                <Share2 size={17} /> Share team
              </Button>
            </div>
          ) : (
            <Panel title="Save team for a match">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Opponent" htmlFor="opp"><input id="opp" autoFocus value={info.opponent} placeholder="Red Lion FC" onChange={(e) => setInfo({ ...info, opponent: e.target.value })} /></Field>
                <Field label="Date" htmlFor="date"><input id="date" type="date" value={info.date} onChange={(e) => setInfo({ ...info, date: e.target.value })} /></Field>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Segmented label="Venue" value={info.venue} options={[['H', 'Home'], ['A', 'Away']]} onChange={(venue) => setInfo({ ...info, venue })} />
                <div className="flex gap-2">
                  <Button variant="quiet" onClick={() => setSaving(false)}>Cancel</Button>
                  <Button variant="primary" onClick={save}>Save match</Button>
                </div>
              </div>
            </Panel>
          )}
          {sheet && filled > 0 && <div className="pt-2"><ShareSheet sheet={sheet} onClose={() => setSharing(false)} /></div>}
        </div>

        <div className="board-col mt-5">
          <MatchPlanCard roles={roles} onRoles={(r) => setDraft({ roles: r })} roleOptions={starters.length ? [...starters, ...bench] : available}
            subs={subPlan} onSubs={(subPlan) => setDraft({ subPlan })} starters={starters} bench={bench} length={defaultLength(format)} byId={byIdP}
            subsEmpty={`Plan who comes on and when (${defaultLength(format)} minute game), so everyone gets a fair game.`} />
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-paper px-4 sm:px-5">
        <button type="button" onClick={() => setSquadOpen(!squadOpen)} aria-expanded={squadOpen} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">Who’s playing</span>
            <span className="block text-sm text-muted">{available.length} of {active.length} available</span>
          </span>
          <ChevronDown size={20} className={`shrink-0 text-muted transition-transform ${squadOpen ? 'rotate-180' : ''}`} />
        </button>
        {squadOpen && (
          <ul className="-mx-1 pb-3">
            {active
              .slice()
              .sort((a, b) => (a.number ?? 99) - (b.number ?? 99))
              .map((p) => {
                const out = draft.unavailable.includes(p.id)
                return (
                  <li key={p.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-1 text-[15px] font-normal text-ink hover:bg-chalk">
                      <input type="checkbox" checked={!out} onChange={() => toggleAvailable(p.id)} />
                      <span className="w-6 text-right font-cond font-bold text-muted">{p.number}</span>
                      <span className={`flex-1 truncate ${out ? 'text-muted line-through' : ''}`}>{p.name}</span>
                      <span className="text-sm text-muted">{p.positions.slice(0, 2).join(', ')}</span>
                      <GameTimeTag share={gameTime.get(p.id)?.share ?? null} />
                    </label>
                  </li>
                )
              })}
          </ul>
        )}
      </section>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Formation">
        <div className="mb-3"><Segmented<string> label="Players per side" value={String(format)} options={FORMATS.map((f) => [String(f), formatLabel(f)])} onChange={(v) => changeFormat(Number(v) as Format)} /></div>
        <ul className="grid gap-1.5 sm:grid-cols-2" aria-label="Formations">
          {formationsFor(format).map((f) => {
            const on = preset?.id === f.id
            const fit = fitOf.get(f.id)
            return (
              <li key={f.id}>
                <button type="button" aria-pressed={on} onClick={() => { usePreset(f.id); setPicking(false) }}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left ${on ? 'border-kit bg-kit-wash' : 'border-line hover:border-ink/30'}`}>
                  <FormationDiagram slots={f.slots} className="w-9 shrink-0" title="" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="font-cond text-xl font-bold leading-tight">{f.name}</span>
                      {f.id === best && <span className="rounded bg-sun px-1.5 text-xs font-bold text-ink" title="Best mix of player fit and your results">Suggested</span>}
                    </span>
                    <span className="block truncate text-sm text-muted">{guideFor(f.id)?.nickname}</span>
                  </span>
                  {fit != null && <span className="text-sm font-semibold tabular-nums text-muted" title="How well this week’s players fit the positions">{Math.round(fit * 100)}%</span>}
                </button>
              </li>
            )
          })}
        </ul>
        <p className="mt-2 text-sm text-muted">% is how well this week’s players fit each shape. Your players stay on when you switch.</p>
        <div className="mt-4 border-t border-line pt-4">
          <AboutShape presetId={preset?.id} shapeName={formation.name} assignments={draft.assignments} slots={slots} players={players} />
        </div>
      </Sheet>
    </div>
  )
}

function GameTimeTag({ share }: { share: number | null }) {
  if (share == null) return <span className="w-11 text-right text-xs text-muted">new</span>
  const pct = Math.round(share * 100)
  return (
    <span title={`${pct}% of possible minutes this season`} className={`w-11 rounded px-1 py-0.5 text-right font-cond text-sm font-bold ${pct < 40 ? 'bg-bib/15 text-[#9a3d0b]' : 'text-muted'}`}>
      {pct}%
    </span>
  )
}

function AboutShape({ presetId, shapeName, assignments, slots, players }: { presetId?: string; shapeName: string; assignments: Assignments; slots: Slot[]; players: { id: string; name: string }[] }) {
  const g = presetId ? guideFor(presetId) : undefined
  if (!g) {
    return (
      <div>
        <h3 className="mb-1 text-lg">About your {shapeName}</h3>
        <p className="text-[15px]">You’ve moved players into a shape of your own. Nothing wrong with that: the board still checks how well everyone fits their position.</p>
        <Link to="/guide" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-kit hover:underline"><BookOpen size={18} /> Formations explained</Link>
      </div>
    )
  }
  const surname = (id?: string | null) => {
    const n = players.find((p) => p.id === id)?.name
    return n ? n.split(/\s+/).slice(-1)[0] : null
  }
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg">About the {presetId}</h3><Tags g={g} /></div>
      <div className="flex items-start gap-3">
        <FormationDiagram slots={slots} highlight={g.key.flatMap((k) => k.slots)} className="w-16 shrink-0" title={`${presetId}, key players in orange`} />
        <div className="min-w-0">
          <p className="font-semibold text-kit-deep">{g.nickname}</p>
          <p className="mt-0.5 text-[15px]">{g.inShort}</p>
        </div>
      </div>
      <h3 className="mb-1.5 mt-4 text-base">Key players</h3>
      <ul className="space-y-2 text-sm">
        {g.key.map((k) => {
          const names = k.slots.map((id) => surname(assignments[id])).filter(Boolean)
          const pos = slots.find((sl) => sl.id === k.slots[0])?.pos
          return (
            <li key={k.role} className="flex gap-2">
              <span className="mt-1 size-2.5 shrink-0 rounded-full bg-bib" aria-hidden />
              <span>
                <span className="font-semibold">{k.role}</span>
                {names.length > 0 ? <span className="text-ink">: {names.join(', ')}</span> : <span className="text-muted">{pos ? ` (${POSITION_LABEL[pos]})` : ''}: not picked yet</span>}
                <span className="block text-muted">{k.why}</span>
              </span>
            </li>
          )
        })}
      </ul>
      <h3 className="mb-1.5 mt-4 text-base">Choose it when</h3>
      <ul className="list-disc space-y-0.5 pl-5 text-sm">{g.chooseWhen.map((c) => <li key={c}>{c}</li>)}</ul>
      <Link to={`/guide?f=${encodeURIComponent(presetId!)}`} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-kit hover:underline"><BookOpen size={18} /> Strengths, risks and alternatives</Link>
    </div>
  )
}

/** Today if it's Sunday, otherwise the coming Sunday. */
function nextSunday(): string {
  const d = new Date()
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7))
  return d.toLocaleDateString('en-CA')
}
