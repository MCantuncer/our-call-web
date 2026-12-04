// The Our Call mark: the line (what the odds need), the light past it, and our dot beyond.
export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <line x1="7" y1="3" x2="7" y2="21" stroke="var(--text)" strokeWidth="2" strokeLinecap="round" />
      <rect x="7" y="10" width="8" height="4" fill="rgb(var(--lamp) / .45)" />
      <circle cx="16.5" cy="12" r="3.6" fill="var(--text)" />
    </svg>
  )
}
