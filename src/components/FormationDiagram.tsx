import type { Slot } from '../types'

/** A small static pitch with role dots. Key roles are drawn in orange bib colour. */
export function FormationDiagram({ slots, highlight = [], className = '', title }: {
  slots: Slot[]
  highlight?: string[]
  className?: string
  title?: string
}) {
  const hi = new Set(highlight)
  const X = (x: number) => 3 + (x / 100) * 62
  const Y = (y: number) => 3 + ((100 - y) / 100) * 99
  return (
    <svg viewBox="0 0 68 105" className={`block rounded-lg ${className}`} {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}>
      <rect width="68" height="105" rx="2.5" fill="var(--color-pitch)" />
      {[1, 3, 5, 7, 9].map((i) => <rect key={i} y={i * 10.5} width="68" height="10.5" fill="var(--color-pitch-alt, #2a7139)" />)}
      <g fill="none" stroke="rgba(255,255,255,.75)" strokeWidth=".5">
        <rect x="2.5" y="2.5" width="63" height="100" />
        <path d="M2.5 52.5h63" />
        <circle cx="34" cy="52.5" r="7" />
        <rect x="15" y="2.5" width="38" height="14" />
        <rect x="15" y="88.5" width="38" height="14" />
      </g>
      {slots.map((s) => {
        const on = hi.has(s.id)
        return (
          <g key={s.id}>
            <circle cx={X(s.x)} cy={Y(s.y)} r="5" fill={on ? 'var(--color-bib)' : 'var(--color-kit)'} stroke="#fff" strokeWidth={on ? 0.9 : 0.5} />
            <text x={X(s.x)} y={Y(s.y) + 1.25} textAnchor="middle" fontSize={s.pos.length > 2 ? 2.9 : 3.5} fontWeight="700" fill="#fff" fontFamily="Barlow Semi Condensed, sans-serif">{s.pos}</text>
          </g>
        )
      })}
    </svg>
  )
}
