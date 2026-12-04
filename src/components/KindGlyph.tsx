/**
 * The two kinds of call as marks: a Solid is a ball on the ground, a "why not" a ball lofted off it. Used on the
 * filter plates, the day tabs and the match card; the row itself draws the same thing on its usual line.
 */
export function KindGlyph({ kind, size = 16 }: { kind: 'solid' | 'why'; size?: number }) {
  return (
    <svg className="kind-glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      {kind === 'solid' ? (
        <>
          <line x1="1" y1="13.5" x2="15" y2="13.5" stroke="currentColor" strokeWidth="1.3" opacity=".55" />
          <circle cx="9.5" cy="9.6" r="3.3" fill="currentColor" />
        </>
      ) : (
        <>
          <line x1="1" y1="13.5" x2="6" y2="13.5" stroke="currentColor" strokeWidth="1.3" opacity=".55" />
          <path d="M2.6 13.5C4 7 7 4.2 10.4 4.3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="12.3" cy="4.5" r="2.9" fill="currentColor" />
        </>
      )}
    </svg>
  )
}
