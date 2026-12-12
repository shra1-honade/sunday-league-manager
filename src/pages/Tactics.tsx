import { BookOpen, RotateCcw, Share2, Sparkles, Trash2, Wand2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Board } from '../components/Board'
import { RolesEditor, SubsEditor } from '../components/MatchPlan'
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

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div>
            <h1 className="text-3xl leading-none">Team sheet</h1>
            <p className="mt-1.5 text-muted">
              <span className="font-cond text-lg font-bold text-ink">{formation.name}</span>
              {!preset && <span className="ml-1.5 rounded bg-kit-wash px-1.5 py-0.5 text-xs font-semibold text-kit-deep">your own shape</span>}
              <span className="mx-2 text-line">|</span>{filled} of {format} picked
              <span className="mx-2 text-line">|</span>positions fit {Math.round(avgFit * 100)}%
              <span className="sr-only">, strength {Math.round(strength * 100)}</span>
            </p>
          </div>
          <Segmented<string> label="Players per side" value={String(format)} options={FORMATS.map((f) => [String(f), formatLabel(f)])} onChange={(v) => changeFormat(Number(v) as Format)} />
        </div>

        <div className="-mx-4 mb-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <div className="flex w-max gap-1.5" role="group" aria-label="Start from a formation">
            {formationsFor(format).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => usePreset(f.id)}
                className={`min-h-10 rounded-full border px-3.5 font-cond text-base font-bold transition-colors duration-150 ${preset?.id === f.id ? 'border-kit bg-kit text-white' : 'border-line bg-paper text-ink hover:border-ink/30'}`}
              >
                {f.name}
              </button>
            ))}
            <Link to="/guide" className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-kit hover:bg-kit-wash">
              <BookOpen size={16} /> What do these mean?
            </Link>
          </div>
        </div>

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
        <p className="mx-auto mt-2 max-w-[680px] text-sm text-muted" aria-live="polite">
          {notice || 'Drag players anywhere on the pitch. Drop one on another to swap, or off the pitch to bench them. Switch to Draw arrows to sketch runs (solid) and passes (dashed).'}
        </p>

        <div className="mx-auto mt-4 flex max-w-[680px] flex-wrap gap-2">
          <Button variant="primary" onClick={() => setDraft({ assignments: autoPick(formation, available, stats).assignments })}>
            <Wand2 size={18} /> Pick best {format === 11 ? 'XI' : 'team'}
          </Button>
          {filled < slots.length && filled > 0 && (
            <Button onClick={() => setDraft({ assignments: autoPick(formation, available, stats, draft.assignments).assignments })}>Fill gaps</Button>
          )}
          <Button onClick={() => (phase ? resetPhase(phase.id) : usePreset(draft.formationId))} title="Put magnets back in the formation's places">
            <RotateCcw size={17} /> Tidy up
          </Button>
          <Button variant="quiet" onClick={() => setDraft({ assignments: {} })} disabled={filled === 0}>
            <Trash2 size={17} /> Clear
          </Button>
        </div>

        <div className="mx-auto mt-6 max-w-[680px]">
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
          {sheet && filled > 0 && <div className="mt-4"><ShareSheet sheet={sheet} onClose={() => setSharing(false)} /></div>}
        </div>

        <div className="mx-auto mt-6 grid max-w-[680px] gap-5">
          <Panel title="Captain and set pieces">
            <RolesEditor roles={roles} options={starters.length ? [...starters, ...bench] : available} onChange={(r) => setDraft({ roles: r })} />
            <p className="mt-2 text-sm text-muted">The captain wears a yellow C on the board and in the shared picture.</p>
          </Panel>
          <Panel title="Sub plan" action={<span className="text-sm text-muted">{defaultLength(format)} minute game</span>}>
            <SubsEditor subs={subPlan} starters={starters} bench={bench} length={defaultLength(format)} onChange={(subPlan) => setDraft({ subPlan })}
              empty="Plan who comes on and when, so everyone gets a fair game. It’s saved with the match and shared with the team." />
          </Panel>
        </div>
      </div>

      <div className="space-y-5">
        <AboutShape presetId={preset?.id} shapeName={formation.name} assignments={draft.assignments} slots={slots} players={players} />
        <Panel title={<span className="flex items-center gap-2"><Sparkles size={18} className="text-kit" /> Best shapes this week</span>}>
          <p className="-mt-1 mb-3 text-sm text-muted">Ranked by how well this week’s players fit each formation, plus your results in it.</p>
          <ol className="divide-y divide-line">
            {suggestions.slice(0, 4).map((s) => {
              const current = s.formation.id === preset?.id
              return (
                <li key={s.formation.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2"><span className="font-cond text-xl font-bold leading-tight">{s.formation.name}</span><span className="truncate text-sm text-muted">{guideFor(s.formation.id)?.nickname}</span></div>
                    <ul className="mt-0.5 space-y-0.5 text-sm text-muted">
                      {s.reasons.map((r) => <li key={r}>{r}</li>)}
                    </ul>
                  </div>
                  {current ? (
                    <span className="mt-1 text-sm font-semibold text-kit">On the board</span>
                  ) : (
                    <Button size="sm" onClick={() => setDraft({ formationId: s.formation.id, shape: s.formation.slots, assignments: s.pick.assignments })}>Use</Button>
                  )}
                </li>
              )
            })}
          </ol>
        </Panel>

        <Panel title="Who can play" action={<span className="text-sm text-muted">{available.length} of {active.length}</span>}>
          <p className="-mt-1 mb-2 text-sm text-muted">The % is each player’s share of minutes this season, so you can spread game time fairly.</p>
          <ul className="-mx-1">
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
        </Panel>
      </div>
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
      <Panel title={`About your ${shapeName}`}>
        <p className="text-[15px]">You’ve moved players into a shape of your own. Nothing wrong with that: the board still checks how well everyone fits their position.</p>
        <Link to="/guide" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-kit hover:underline"><BookOpen size={18} /> Formations explained</Link>
      </Panel>
    )
  }
  const surname = (id?: string | null) => {
    const n = players.find((p) => p.id === id)?.name
    return n ? n.split(/\s+/).slice(-1)[0] : null
  }
  return (
    <Panel title={<span>About the {presetId}</span>} action={<Tags g={g} />}>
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
    </Panel>
  )
}

/** Today if it's Sunday, otherwise the coming Sunday. */
function nextSunday(): string {
  const d = new Date()
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7))
  return d.toLocaleDateString('en-CA')
}
