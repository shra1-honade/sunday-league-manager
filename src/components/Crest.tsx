/** The team badge: a shield with the team's initials. */
export function Crest({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'FC'
  return (
    <svg width={size} height={size * 1.15} viewBox="0 0 40 46" aria-hidden="true" className="shrink-0">
      <path d="M20 1.5 37 7v15c0 11-7.6 19-17 22.5C10.6 41 3 33 3 22V7z" fill="var(--color-kit)" />
      <path d="M20 1.5 37 7v15c0 11-7.6 19-17 22.5V1.5z" fill="var(--color-kit-deep)" />
      <path d="M3 17h34" stroke="#fff" strokeWidth="2.2" />
      <text x="20" y="34" textAnchor="middle" fontFamily="Barlow Semi Condensed, sans-serif" fontWeight="700" fontSize="13" fill="#fff">{initials}</text>
    </svg>
  )
}
