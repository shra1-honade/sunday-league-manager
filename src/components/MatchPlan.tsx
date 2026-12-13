import { ChevronDown, Plus, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { uid } from '../store'
import type { Player, Roles, SubEvent } from '../types'

const ROLE_FIELDS: [keyof Roles, string][] = [
  ['captain', 'Captain'],
  ['penalties', 'Penalties'],
  ['freeKicks', 'Free kicks'],
  ['cornersLeft', 'Corners from the left'],
  ['cornersRight', 'Corners from the right'],
]

const nameOf = (p: Player) => (p.number != null ? `${p.number} ${p.name}` : p.name)

/** Captain and set-piece takers. */
export function RolesEditor({ roles, options, onChange }: { roles: Roles; options: Player[]; onChange: (r: Roles) => void }) {
  return (
    <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
      {ROLE_FIELDS.map(([k, label]) => (
        <label key={k} className="grid gap-1 text-sm font-semibold text-muted">
          {label}
          <select value={roles[k] ?? ''} onChange={(e) => onChange({ ...roles, [k]: e.target.value || undefined })} className="font-normal text-ink">
            <option value="">Not set</option>
            {options.map((p) => <option key={p.id} value={p.id}>{nameOf(p)}</option>)}
          </select>
        </label>
      ))}
    </div>
  )
}

/** Substitutions: a plan before the game, or a log of what happened. */
export function SubsEditor({ subs, starters, bench, length, onChange, empty }: {
  subs: SubEvent[]
  /** Players who start on the pitch. */
  starters: Player[]
  /** Players who can come on. */
  bench: Player[]
  length: number
  onChange: (subs: SubEvent[]) => void
  empty: string
}) {
  const sorted = [...subs].sort((a, b) => a.minute - b.minute)
  const set = (id: string, patch: Partial<SubEvent>) => onChange(subs.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  function add() {
    const minute = sorted.length ? Math.min(length - 5, sorted[sorted.length - 1].minute + 10) : Math.round(length * 0.6)
    const usedOn = new Set(subs.map((s) => s.on))
    const usedOff = new Set(subs.map((s) => s.off))
    const fresh = bench.filter((p) => !usedOn.has(p.id))
    const on = fresh.find((p) => p.positions[0] !== 'GK') ?? fresh[0] ?? bench[0]
    // take off someone in the same position, never the keeper unless a keeper is coming on
    const keeperOn = on?.positions[0] === 'GK'
    const free = starters.filter((p) => !usedOff.has(p.id) && (keeperOn || p.positions[0] !== 'GK'))
    const off = free.find((p) => on && p.positions[0] === on.positions[0]) ?? free.find((p) => on && p.positions.some((x) => on.positions.includes(x))) ?? free[free.length - 1]
    if (!on) return
    onChange([...subs, { id: uid().slice(0, 8), minute, off: off?.id ?? null, on: on.id }])
  }
  // anyone who has come on can later go off again
  const offOptions = [...starters, ...bench.filter((p) => subs.some((s) => s.on === p.id))]
  return (
    <div>
      {sorted.length === 0 && <p className="mb-2 text-sm text-muted">{empty}</p>}
      <ul className="space-y-2">
        {sorted.map((s) => (
          <li key={s.id} className="grid grid-cols-[72px_minmax(0,1fr)_40px] items-center gap-2 rounded-xl bg-chalk p-2">
            <label className="relative">
              <span className="sr-only">Minute</span>
              <input type="number" inputMode="numeric" min={1} max={length} value={s.minute}
                onChange={(e) => set(s.id, { minute: Math.max(1, Math.min(length, Number(e.target.value) || 1)) })} className="!pr-5 text-right font-cond text-lg font-bold" />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-muted">’</span>
            </label>
            <label className="col-start-2 row-start-1 flex min-w-0 items-center gap-2 text-sm">
              <span className="w-7 shrink-0 font-semibold text-win">On</span>
              <select aria-label="Coming on" value={s.on} onChange={(e) => set(s.id, { on: e.target.value })}>
                {bench.map((p) => <option key={p.id} value={p.id}>{nameOf(p)}</option>)}
              </select>
            </label>
            <label className="col-start-2 row-start-2 flex min-w-0 items-center gap-2 text-sm">
              <span className="w-7 shrink-0 font-semibold text-loss">Off</span>
              <select aria-label="Going off" value={s.off ?? ''} onChange={(e) => set(s.id, { off: e.target.value || null })}>
                <option value="">Nobody (fills a gap)</option>
                {offOptions.filter((p) => p.id !== s.on).map((p) => <option key={p.id} value={p.id}>{nameOf(p)}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Remove substitution" onClick={() => onChange(subs.filter((x) => x.id !== s.id))}
              className="col-start-3 row-start-1 grid size-10 place-items-center rounded-lg text-muted hover:bg-paper hover:text-loss"><X size={18} /></button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={add} disabled={bench.length === 0}
        className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-semibold text-kit hover:bg-kit-wash disabled:opacity-40">
        <Plus size={17} /> Add a substitution
      </button>
    </div>
  )
}

/** "60’ Okafor on for Ford" */
export function subLine(s: SubEvent, byId: Map<string, Player>): string {
  const on = byId.get(s.on)?.name ?? 'Sub'
  const off = s.off ? byId.get(s.off)?.name : undefined
  return `${s.minute}’ ${on} on${off ? ` for ${off}` : ''}`
}

function Fold({ title, summary, children }: { title: string; summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border-t border-line first:border-t-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{title}</span>
          <span className="block truncate text-sm text-muted">{summary}</span>
        </span>
        <ChevronDown size={20} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  )
}

/** Captain, set-piece takers and subs in one card, each folded to a one-line summary. */
export function MatchPlanCard({ roles, onRoles, roleOptions, subs, onSubs, starters, bench, length, onLength, byId, subsEmpty }: {
  roles: Roles
  onRoles: (r: Roles) => void
  roleOptions: Player[]
  subs: SubEvent[]
  onSubs: (s: SubEvent[]) => void
  starters: Player[]
  bench: Player[]
  length: number
  onLength?: (n: number) => void
  byId: Map<string, Player>
  subsEmpty: string
}) {
  const short = (id?: string) => (id ? byId.get(id)?.name.split(/\s+/).slice(-1)[0] : undefined)
  const roleBits = [
    roles.captain && `Captain ${short(roles.captain)}`,
    roles.penalties && `pens ${short(roles.penalties)}`,
    roles.freeKicks && `free kicks ${short(roles.freeKicks)}`,
    (roles.cornersLeft || roles.cornersRight) && `corners ${[short(roles.cornersLeft), short(roles.cornersRight)].filter(Boolean).join(' and ')}`,
  ].filter(Boolean) as string[]
  const sorted = [...subs].sort((a, b) => a.minute - b.minute)
  const subSummary = sorted.length
    ? sorted.slice(0, 2).map((e) => `${e.minute}’ ${short(e.on)}`).join(', ') + (sorted.length > 2 ? ` and ${sorted.length - 2} more` : '')
    : 'None yet'
  return (
    <section className="rounded-2xl border border-line bg-paper px-4 sm:px-5">
      <Fold title="Captain and set pieces" summary={roleBits.length ? roleBits.join(', ') : 'Not set'}>
        <RolesEditor roles={roles} options={roleOptions} onChange={onRoles} />
      </Fold>
      <Fold title="Substitutions" summary={subSummary}>
        {onLength && (
          <label className="mb-3 flex items-center gap-2 text-sm text-muted">Match length
            <input type="number" inputMode="numeric" min={20} max={120} value={length} onChange={(e) => onLength(Math.max(20, Math.min(120, Number(e.target.value) || 90)))} className="!min-h-9 !w-16 !py-1 text-right" />
            minutes
          </label>
        )}
        <SubsEditor subs={subs} starters={starters} bench={bench} length={length} onChange={onSubs} empty={subsEmpty} />
      </Fold>
    </section>
  )
}
