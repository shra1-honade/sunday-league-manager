import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Result } from '../types'
import type { Insight } from '../lib/insights'

export function Card({ title, action, children, className = '' }: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`rounded-xl border border-slate-800 bg-slate-900/60 p-4 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

type Variant = 'primary' | 'ghost' | 'danger'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  ghost: 'border border-slate-700 hover:bg-slate-800 text-slate-200',
  danger: 'border border-red-800 text-red-300 hover:bg-red-950',
}

export function Button({ variant = 'ghost', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...rest}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 ${VARIANTS[variant]} ${className}`}
    />
  )
}

const RESULT_CLS: Record<Result, string> = {
  W: 'bg-emerald-600',
  D: 'bg-slate-500',
  L: 'bg-red-600',
}

export function ResultChip({ r }: { r: Result }) {
  return (
    <span className={`inline-flex h-6 w-6 items-center justify-center rounded text-xs font-bold text-white ${RESULT_CLS[r]}`}>
      {r}
    </span>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-800/60 px-3 py-2">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-xl font-bold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  )
}

const TONE: Record<Insight['tone'], string> = {
  good: 'border-emerald-700 bg-emerald-950/40 text-emerald-200',
  warn: 'border-amber-700 bg-amber-950/40 text-amber-200',
  info: 'border-slate-700 bg-slate-800/40 text-slate-200',
}
const ICON: Record<Insight['tone'], string> = { good: '▲', warn: '!', info: '•' }

export function InsightList({ items }: { items: Insight[] }) {
  if (!items.length) return <p className="text-sm text-slate-500">Nothing to flag yet.</p>
  return (
    <ul className="space-y-2">
      {items.map((i, k) => (
        <li key={k} className={`flex gap-2 rounded-md border px-3 py-2 text-sm ${TONE[i.tone]}`}>
          <span className="font-bold">{ICON[i.tone]}</span>
          <span>{i.text}</span>
        </li>
      ))}
    </ul>
  )
}

export function fitColor(fit: number): string {
  if (fit >= 0.85) return 'bg-emerald-500 text-emerald-950'
  if (fit >= 0.65) return 'bg-amber-400 text-amber-950'
  return 'bg-red-500 text-white'
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">{children}</div>
}
