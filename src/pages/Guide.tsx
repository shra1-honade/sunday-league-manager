import { ArrowRight, Check, ChevronDown, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FormationDiagram } from '../components/FormationDiagram'
import { Button, Panel, Segmented } from '../components/ui'
import { formatLabel, formationsFor, getFormation } from '../lib/formations'
import { POSITION_JOB, QUICK_PICK, guideFor, type FormationGuide } from '../lib/guide'
import { POSITION_LABEL } from '../lib/positions'
import { useStore } from '../store'
import { FORMATS, type Format, type Position } from '../types'

const STYLE_TONE: Record<string, string> = {
  Defensive: 'bg-kit-wash text-kit-deep',
  Balanced: 'bg-chalk text-ink',
  Attacking: 'bg-[#fdeee4] text-[#9a3d0b]',
  Direct: 'bg-[#fff6d6] text-[#6b5300]',
}

export function Tags({ g }: { g: FormationGuide }) {
  return (
    <span className="flex flex-wrap gap-1.5 text-xs font-semibold">
      <span className={`rounded px-1.5 py-0.5 ${STYLE_TONE[g.style]}`}>{g.style}</span>
      <span className="rounded bg-chalk px-1.5 py-0.5 text-muted">{g.level}</span>
    </span>
  )
}

function List({ items, tone }: { items: string[]; tone: 'good' | 'warn' }) {
  return (
    <ul className="space-y-1.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2">
          {tone === 'good'
            ? <Check size={17} className="mt-0.5 shrink-0 text-win" aria-hidden />
            : <TriangleAlert size={16} className="mt-0.5 shrink-0 text-bib" aria-hidden />}
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function FormationCard({ id, open, onToggle, onTry }: { id: string; open: boolean; onToggle: () => void; onTry: () => void }) {
  const f = getFormation(id)
  const g = guideFor(id)
  if (!g) return null
  const keySlots = g.key.flatMap((k) => k.slots)
  return (
    <article id={`f-${id}`} className="scroll-mt-20 rounded-2xl border border-line bg-paper p-4 sm:p-5">
      <div className="flex items-start gap-4">
        <FormationDiagram slots={f.slots} highlight={keySlots} className="w-24 shrink-0 sm:w-32" title={`${id} diagram, key players in orange`} />
        <div className="min-w-0 flex-1">
          <h2 className="font-cond text-3xl font-bold leading-none">{id}</h2>
          <p className="mt-0.5 font-semibold text-kit-deep">{g.nickname}</p>
          <div className="mt-2"><Tags g={g} /></div>
          <p className="mt-2 text-[15px] text-ink">{g.inShort}</p>
          <p className="mt-2 text-sm text-muted"><span className="font-semibold text-ink">Best for: </span>{g.suits.map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : t)).join('; ')}.</p>
        </div>
      </div>

      {open && (
        <div className="mt-5 space-y-5 text-[15px]">
          <section>
            <h3 className="mb-1 text-lg">How it plays</h3>
            <p>{g.howItPlays}</p>
          </section>
          <section>
            <h3 className="mb-2 text-lg">The players who make it work</h3>
            <ul className="space-y-2.5">
              {g.key.map((k) => (
                <li key={k.role} className="flex gap-2.5">
                  <span className="mt-1.5 size-3 shrink-0 rounded-full bg-bib" aria-hidden />
                  <span><span className="font-semibold">{k.role}.</span> {k.why}</span>
                </li>
              ))}
            </ul>
          </section>
          <div className="grid gap-5 sm:grid-cols-2">
            <section><h3 className="mb-2 text-lg">Good at</h3><List items={g.strengths} tone="good" /></section>
            <section><h3 className="mb-2 text-lg">Watch out for</h3><List items={g.watchOut} tone="warn" /></section>
          </div>
          <div className="grid gap-5 rounded-xl bg-chalk p-4 sm:grid-cols-2">
            <section><h3 className="mb-2 text-lg">Choose it when</h3><List items={g.chooseWhen} tone="good" /></section>
            <section><h3 className="mb-2 text-lg">Think twice when</h3><List items={g.avoidWhen} tone="warn" /></section>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" onClick={onToggle} aria-expanded={open}>
          <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} /> {open ? 'Show less' : 'Explain it fully'}
        </Button>
        <Button size="sm" variant="quiet" onClick={onTry}>Try it on the board <ArrowRight size={16} /></Button>
      </div>
    </article>
  )
}

export default function Guide() {
  const storeFormat: Format = useStore((s) => s.format) ?? 11
  const setFormat = useStore((s) => s.setFormat)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const asked = params.get('f')
  const askedFormat = asked ? (FORMATS.find((n) => formationsFor(n).some((f) => f.id === asked)) ?? storeFormat) : storeFormat
  const [format, setLocalFormat] = useState<Format>(askedFormat)
  const [open, setOpen] = useState<string | null>(asked)

  useEffect(() => {
    if (asked) document.getElementById(`f-${asked}`)?.scrollIntoView({ block: 'start' })
  }, [asked])

  const jump = (id: string) => {
    setOpen(id)
    requestAnimationFrame(() => document.getElementById(`f-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const tryIt = (id: string) => {
    if (format !== storeFormat) setFormat(format)
    navigate(`/tactics?try=${encodeURIComponent(id)}`)
  }
  const roles = [...new Set(formationsFor(format).flatMap((f) => f.slots.map((s) => s.pos)))] as Position[]
  const ORDER: Position[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST']

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl leading-none">Formations explained</h1>
          <p className="mt-1.5 text-muted">What each shape is, who it suits and when to use it.</p>
        </div>
        <Segmented<string> label="Players per side" value={String(format)} options={FORMATS.map((f) => [String(f), formatLabel(f)])} onChange={(v) => { setLocalFormat(Number(v) as Format); setOpen(null) }} />
      </div>

      <Panel title="How to read a formation">
        <div className="space-y-2 text-[15px]">
          <p>
            The numbers count your outfield players from your own goal forwards. The goalkeeper is never counted.
            So <b>{format === 11 ? '4-4-2' : format === 9 ? '3-3-2' : '2-3-1'}</b> means{' '}
            {format === 11 ? '4 defenders, 4 midfielders and 2 strikers' : format === 9 ? '3 defenders, 3 midfielders and 2 strikers' : '2 defenders, 3 midfielders and 1 striker'}.
            A fourth number, as in 4-2-3-1, just splits the midfield into a deeper and a more attacking line.
          </p>
          <p>More numbers at the front means more attacking; more at the back means harder to score against. The shape is where players start: everyone moves up when you have the ball and drops back when you don’t.</p>
          <p className="text-muted">Pick the shape that suits the players you have this week, not the one the professionals use. The board’s “Best shapes this week” does this for you based on positions and results.</p>
        </div>
      </Panel>

      <Panel title="Which one should I pick?">
        <ul className="divide-y divide-line">
          {QUICK_PICK[format].map((q) => (
            <li key={q.if} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5 first:pt-0 last:pb-0">
              <span className="text-[15px]">If your team {q.if}</span>
              <span className="flex gap-1.5">
                {q.pick.map((id) => (
                  <button key={id} type="button" onClick={() => jump(id)} className="min-h-9 rounded-full border border-kit/30 bg-kit-wash px-3 font-cond text-base font-bold text-kit-deep hover:border-kit">
                    {id}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Panel>

      <p className="flex items-center gap-2 text-sm text-muted">
        <span className="size-3 rounded-full bg-bib" aria-hidden /> Orange dots on the diagrams are the positions that make each shape work.
      </p>

      <div className="space-y-4">
        {formationsFor(format).map((f) => (
          <FormationCard key={f.id} id={f.id} open={open === f.id} onToggle={() => setOpen(open === f.id ? null : f.id)} onTry={() => tryIt(f.id)} />
        ))}
      </div>

      <Panel title="What each position does">
        <dl className="divide-y divide-line">
          {ORDER.filter((p) => roles.includes(p)).map((p) => (
            <div key={p} className="grid grid-cols-[3.25rem_1fr] gap-3 py-2.5 first:pt-0 last:pb-0">
              <dt className="font-cond text-lg font-bold text-kit-deep">{p}</dt>
              <dd className="text-[15px]"><span className="font-semibold">{POSITION_LABEL[p]}.</span> {POSITION_JOB[p]}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  )
}
