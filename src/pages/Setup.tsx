import { ArrowLeft, ClipboardPaste, Plus, X } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Crest } from '../components/Crest'
import { FormationDiagram } from '../components/FormationDiagram'
import { Button } from '../components/ui'
import { demoData } from '../lib/demo'
import { formatLabel, formationsFor, getFormation } from '../lib/formations'
import { guideFor } from '../lib/guide'
import { autoPick, suggestFormations } from '../lib/lineup'
import { ROLES, parseNames, positionsFromRoles, type RoleKey } from '../lib/setup'
import { uid, useStore } from '../store'
import type { Format, Player } from '../types'

interface Row { id: string; name: string; number?: number; roles: RoleKey[] }

const SIDES: [Format, string][] = [
  [11, 'Full-size pitch, the usual for adult Sunday leagues'],
  [9, 'Mid-size pitch, common in youth football'],
  [7, 'Small pitch, shorter games'],
]

export const BOARD_TIP_KEY = 'slm:tip:board:v1'

/** First run: team, squad, formation, then straight onto the board with the team picked. */
export default function Setup() {
  const navigate = useNavigate()
  const { replaceAll, setTeamName, setFormat, setOnboarded } = useStore()
  const [step, setStep] = useState(0)
  const [team, setTeam] = useState('')
  const [format, setSide] = useState<Format>(11)
  const [rows, setRows] = useState<Row[]>([])
  const [pasting, setPasting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [quick, setQuick] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const quickRef = useRef<HTMLInputElement>(null)

  const players: Player[] = useMemo(() => rows.filter((r) => r.name.trim()).map((r) => ({
    id: r.id, name: r.name.trim(), number: r.number, positions: positionsFromRoles(r.roles), rating: 6, foot: 'R', active: true,
  })), [rows])
  const suggestions = useMemo(() => (step === 2 ? suggestFormations(players, players, [], format) : []), [step, players, format])
  const formationId = chosen ?? suggestions[0]?.formation.id ?? null

  function addNames(list: { name: string; number?: number }[]) {
    const have = new Set(rows.map((r) => r.name.trim().toLowerCase()))
    const fresh = list.filter((n) => !have.has(n.name.toLowerCase())).map((n) => ({ id: uid(), name: n.name, number: n.number, roles: [] as RoleKey[] }))
    setRows([...rows, ...fresh])
    return fresh.length
  }
  function quickAdd(e: FormEvent) {
    e.preventDefault()
    const parsed = parseNames(quick)
    if (parsed.length) addNames(parsed)
    setQuick('')
    quickRef.current?.focus()
  }
  const patch = (id: string, p: Partial<Row>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...p } : r)))
  const toggleRole = (r: Row, k: RoleKey) => patch(r.id, { roles: r.roles.includes(k) ? r.roles.filter((x) => x !== k) : [...r.roles, k] })

  function finish() {
    const f = getFormation(formationId ?? formationsFor(format)[0].id)
    replaceAll({
      teamName: team.trim() || 'My Sunday XI',
      format,
      players,
      matches: [],
      draft: { formationId: f.id, shape: f.slots, assignments: players.length ? autoPick(f, players).assignments : {}, unavailable: [] },
      onboarded: true,
    })
    try { localStorage.setItem(BOARD_TIP_KEY, players.length ? 'show' : 'done') } catch { /* private mode */ }
    navigate(players.length ? '/tactics' : '/squad')
  }
  function skip() {
    if (team.trim()) setTeamName(team.trim())
    setFormat(format)
    setOnboarded(true)
    navigate('/')
  }
  function sample() {
    replaceAll({ ...demoData(), onboarded: true })
    navigate('/')
  }

  const keepers = rows.filter((r) => r.roles.includes('keeper')).length
  const named = players.length
  const unsorted = rows.filter((r) => r.name.trim() && r.roles.length === 0).length

  return (
    <div className="min-h-dvh bg-chalk">
      <header className="mx-auto flex max-w-xl items-center gap-3 px-4 pb-2 pt-[max(16px,env(safe-area-inset-top))] sm:px-6 sm:pt-8">
        <div className="flex flex-1 items-center gap-1.5" role="progressbar" aria-label="Setup progress" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step + 1} aria-valuetext={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${i <= step ? 'bg-kit' : 'bg-line'}`} />)}
        </div>
        <span className="text-sm tabular-nums text-muted">Step {step + 1} of 3</span>
        <button type="button" onClick={skip} className="-mr-2 min-h-11 rounded-lg px-2 text-sm font-semibold text-muted hover:bg-paper hover:text-ink">Skip setup</button>
      </header>

      <main className="mx-auto max-w-xl px-4 pb-32 pt-4 sm:px-6">
        {step === 0 && (
          <section aria-labelledby="s1">
            <h1 id="s1" className="text-[2.1rem] leading-[1.05]">Set up your team</h1>
            <p className="mt-2 text-muted">Three quick steps, about two minutes. You can change all of it later.</p>

            <label htmlFor="team" className="mt-7 block font-semibold">Team name</label>
            <div className="mt-1.5 flex items-center gap-3">
              <Crest name={team || 'My Sunday XI'} size={44} />
              <input id="team" autoFocus value={team} maxLength={40} placeholder="Red Lion Sunday XI" autoComplete="off"
                onChange={(e) => setTeam(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') setStep(1) }} />
            </div>

            <fieldset className="mt-7">
              <legend className="font-semibold">How many a side?</legend>
              <div className="mt-2 grid gap-2" role="radiogroup" aria-label="Players per side">
                {SIDES.map(([f, hint]) => (
                  <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setSide(f)}
                    className={`flex min-h-16 items-center gap-4 rounded-xl border bg-paper px-4 py-3 text-left transition-colors duration-150 ${format === f ? 'border-kit ring-1 ring-kit' : 'border-line hover:border-ink/30'}`}>
                    <span className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${format === f ? 'border-kit' : 'border-line'}`}>
                      {format === f && <span className="size-2.5 rounded-full bg-kit" />}
                    </span>
                    <span>
                      <span className="block font-cond text-xl font-bold leading-tight">{formatLabel(f)}</span>
                      <span className="block text-sm text-muted">{hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <p className="mt-8 text-sm text-muted">
              Just having a look?{' '}
              <button type="button" onClick={sample} className="font-semibold text-kit underline-offset-4 hover:underline">Try it with a sample team</button>
            </p>
          </section>
        )}

        {step === 1 && (
          <section aria-labelledby="s2">
            <h1 id="s2" className="text-[2.1rem] leading-[1.05]">Who’s in the squad?</h1>
            <p className="mt-2 text-muted">Paste the names from your team’s group chat, or add them one by one. Then tap where each player usually plays, so the app can pick your best team.</p>

            <div className="mt-6 rounded-xl border border-line bg-paper">
              {!pasting ? (
                <button type="button" onClick={() => setPasting(true)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left font-semibold text-kit">
                  <ClipboardPaste size={20} /> Paste a list of names
                </button>
              ) : (
                <div className="p-3">
                  <label htmlFor="paste" className="text-sm font-semibold">One name per line, numbers and emoji are fine</label>
                  <textarea id="paste" autoFocus rows={5} value={pasted} onChange={(e) => setPasted(e.target.value)} className="mt-1.5"
                    placeholder={'1. Dave Morris\n2. Liam Carter 4\n3. Josh Patel ⚽'} />
                  <div className="mt-2 flex justify-end gap-2">
                    <Button variant="quiet" onClick={() => { setPasting(false); setPasted('') }}>Cancel</Button>
                    <Button variant="primary" disabled={parseNames(pasted).length === 0}
                      onClick={() => { addNames(parseNames(pasted)); setPasted(''); setPasting(false) }}>
                      Add {parseNames(pasted).length || ''} {parseNames(pasted).length === 1 ? 'name' : 'names'}
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {rows.length > 0 && (
              <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-paper" aria-label="Squad">
                {rows.map((r, i) => (
                  <li key={r.id} className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <input aria-label={`Shirt number for ${r.name || `player ${i + 1}`}`} type="number" inputMode="numeric" min={1} max={99} placeholder="#"
                        value={r.number ?? ''} onChange={(e) => patch(r.id, { number: e.target.value ? Number(e.target.value) : undefined })}
                        className="!w-14 shrink-0 !px-2 text-center font-cond !text-lg font-bold" />
                      <input aria-label={`Player ${i + 1} name`} value={r.name} onChange={(e) => patch(r.id, { name: e.target.value })} className="min-w-0 flex-1 font-semibold" />
                      <button type="button" aria-label={`Remove ${r.name}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))}
                        className="grid size-11 shrink-0 place-items-center rounded-lg text-muted hover:bg-chalk hover:text-loss"><X size={18} /></button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5 sm:pl-16" role="group" aria-label={`Where ${r.name || 'this player'} plays`}>
                      {ROLES.map((role) => {
                        const on = r.roles.includes(role.key)
                        return (
                          <button key={role.key} type="button" aria-pressed={on} onClick={() => toggleRole(r, role.key)}
                            className={`min-h-9 rounded-full border px-2.5 text-[13px] font-semibold transition-colors duration-150 sm:px-3 sm:text-sm ${on ? 'border-kit bg-kit text-white' : 'border-line text-ink hover:border-ink/30'}`}>
                            {role.label}
                          </button>
                        )
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={quickAdd} className="mt-3 flex gap-2">
              <input ref={quickRef} aria-label="Add a player" value={quick} placeholder={rows.length ? 'Add another player' : 'Add a player, e.g. Jamie Ford'} autoComplete="off" onChange={(e) => setQuick(e.target.value)} />
              <Button type="submit" disabled={!quick.trim()} aria-label="Add player"><Plus size={18} /> Add</Button>
            </form>

            <p className="mt-4 text-sm" aria-live="polite">
              <span className="font-semibold">{named} {named === 1 ? 'player' : 'players'}</span>
              {named > 0 && named < format && <span className="text-[#9a3d0b]">. Add at least {format} to fill a team.</span>}
              {named >= format && keepers === 0 && <span className="text-[#9a3d0b]">. Nobody is marked as a keeper yet.</span>}
              {named >= format && keepers > 0 && unsorted > 0 && <span className="text-muted">. {unsorted} still {unsorted === 1 ? 'needs' : 'need'} a position.</span>}
              {named >= format && keepers > 0 && unsorted === 0 && <span className="text-muted">. Enough for a team, with {named - format} on the bench.</span>}
            </p>
          </section>
        )}

        {step === 2 && (
          <section aria-labelledby="s3">
            <h1 id="s3" className="text-[2.1rem] leading-[1.05]">Pick a formation</h1>
            <p className="mt-2 text-muted">
              {named ? 'The suggested one suits your players best. Not sure? Go with it, you can try others on the board.' : 'Add players later and the app will suggest the best shape for them.'}
            </p>
            <ul className="mt-6 grid gap-2" role="radiogroup" aria-label="Formation">
              {(suggestions.length ? suggestions.map((s) => s.formation) : []).map((f, i) => {
                const g = guideFor(f.id)
                const on = formationId === f.id
                const fit = suggestions.find((s) => s.formation.id === f.id)?.pick.avgFit
                return (
                  <li key={f.id}>
                    <button type="button" role="radio" aria-checked={on} onClick={() => setChosen(f.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border bg-paper p-3 text-left transition-colors duration-150 ${on ? 'border-kit ring-1 ring-kit' : 'border-line hover:border-ink/30'}`}>
                      <FormationDiagram slots={f.slots} className="w-10 shrink-0" title="" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="font-cond text-xl font-bold leading-tight">{f.name}</span>
                          {i === 0 && named > 0 && <span className="rounded bg-sun px-1.5 text-xs font-bold text-ink">Suggested</span>}
                        </span>
                        <span className="block text-sm text-muted">{g?.nickname}{g?.inShort ? `. ${g.inShort.split('. ')[0].replace(/\.$/, '')}.` : ''}</span>
                      </span>
                      {named > 0 && fit != null && <span className="shrink-0 text-sm font-semibold tabular-nums text-muted" title="How well your players fit the positions">{Math.round(fit * 100)}% fit</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </main>

      <footer className="fixed inset-x-0 bottom-0 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-4 py-3 sm:px-6">
          {step > 0 && <Button variant="quiet" onClick={() => setStep(step - 1)}><ArrowLeft size={18} /> Back</Button>}
          <div className="flex-1" />
          {step === 0 && <Button variant="primary" className="min-w-36" onClick={() => setStep(1)}>Next: your squad</Button>}
          {step === 1 && <Button variant={named ? 'primary' : 'secondary'} className="min-w-36" onClick={() => setStep(2)}>{named ? 'Next: formation' : 'Add players later'}</Button>}
          {step === 2 && <Button variant="primary" className="min-w-36" onClick={finish}>{named ? 'Show my team' : 'Finish'}</Button>}
        </div>
      </footer>
    </div>
  )
}
