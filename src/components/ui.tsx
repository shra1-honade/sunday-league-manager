import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { AlertTriangle, Info, Minus, Plus, TrendingUp } from 'lucide-react'
import type { Result } from '../types'
import type { Insight } from '../lib/insights'

/** A titled section on a white sheet. Use sparingly: one per task, not one per fact. */
export function Panel({ title, action, children, className = '', flush = false }: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  flush?: boolean
}) {
  return (
    <section className={`rounded-2xl border border-line bg-paper ${flush ? '' : 'p-4 sm:p-5'} ${className}`}>
      {(title || action) && (
        <div className={`mb-3 flex min-h-9 items-center justify-between gap-3 ${flush ? 'px-4 pt-4 sm:px-5' : ''}`}>
          {title && <h2 className="text-xl">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-kit text-white hover:bg-kit-deep active:bg-kit-deep shadow-[0_1px_0_rgba(0,0,0,.08)]',
  secondary: 'border border-line bg-paper text-ink hover:border-ink/30 hover:bg-chalk',
  quiet: 'text-kit hover:bg-kit-wash',
  danger: 'border border-loss/35 bg-paper text-loss hover:bg-loss/5',
}

export function Button({ variant = 'secondary', size = 'md', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] font-semibold transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40
        ${size === 'sm' ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-4 text-[15px]'} ${VARIANTS[variant]} ${className}`}
    />
  )
}

const RESULT: Record<Result, { cls: string; word: string }> = {
  W: { cls: 'bg-win text-white', word: 'Win' },
  D: { cls: 'bg-draw text-white', word: 'Draw' },
  L: { cls: 'bg-loss text-white', word: 'Loss' },
}

export function ResultTile({ r, score, size = 'md' }: { r: Result; score?: string; size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'h-6 min-w-6 text-[13px]' : 'h-9 min-w-9 text-base'
  return (
    <span title={RESULT[r].word} className={`inline-flex ${s} items-center justify-center rounded-md px-1.5 font-cond font-bold ${RESULT[r].cls}`}>
      {score ?? r}
    </span>
  )
}

export const resultWord = (r: Result) => RESULT[r].word

/** Big +/- buttons: easy with cold thumbs on a touchline. */
export function Stepper({ value, onChange, disabled, label }: { value: number; onChange: (v: number) => void; disabled?: boolean; label: string }) {
  return (
    <div className={`inline-flex items-center rounded-[10px] border border-line bg-paper ${disabled ? 'opacity-40' : ''}`} role="group" aria-label={label}>
      <button type="button" disabled={disabled || value <= 0} onClick={() => onChange(value - 1)} className="flex h-10 w-9 items-center justify-center text-muted hover:text-ink disabled:opacity-30" aria-label={`Fewer ${label}`}>
        <Minus size={16} strokeWidth={2.5} />
      </button>
      <span className="w-6 text-center font-cond text-lg font-bold">{value}</span>
      <button type="button" disabled={disabled} onClick={() => onChange(value + 1)} className="flex h-10 w-9 items-center justify-center text-muted hover:text-ink disabled:opacity-30" aria-label={`More ${label}`}>
        <Plus size={16} strokeWidth={2.5} />
      </button>
    </div>
  )
}

/** Segmented choice (Home/Away, Planned/Played…). */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[10px] bg-chalk p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`min-h-9 rounded-[7px] px-3.5 text-sm font-semibold transition-colors duration-150 ${value === v ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(19,32,26,.15)]' : 'text-muted hover:text-ink'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, htmlFor, children, className = '' }: { label: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  )
}

const TONE: Record<Insight['tone'], { icon: ReactNode; cls: string }> = {
  good: { icon: <TrendingUp size={18} />, cls: 'text-win' },
  warn: { icon: <AlertTriangle size={18} />, cls: 'text-bib' },
  info: { icon: <Info size={18} />, cls: 'text-muted' },
}

export function InsightList({ items }: { items: Insight[] }) {
  if (!items.length) return <p className="text-muted">Nothing stands out yet. Log a few more results.</p>
  return (
    <ul className="divide-y divide-line">
      {items.map((i, k) => (
        <li key={k} className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
          <span className={`mt-0.5 shrink-0 ${TONE[i.tone].cls}`}>{TONE[i.tone].icon}</span>
          <span className="text-[15px] leading-snug">{i.text}</span>
        </li>
      ))}
    </ul>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-paper px-6 py-10 text-center">
      <h2 className="text-xl">{title}</h2>
      {children && <p className="mx-auto mt-1.5 max-w-sm text-muted">{children}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export function fitTone(fit: number): string {
  if (fit >= 0.85) return 'bg-fit-good text-white'
  if (fit >= 0.65) return 'bg-fit-ok text-ink'
  return 'bg-fit-poor text-white'
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts)
}
