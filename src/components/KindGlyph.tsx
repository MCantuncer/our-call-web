export type Kind = 'solid' | 'why' | 'twist'

/**
 * The kinds of call as marks: a Solid is a ball on the ground, a "why not" a ball lofted off it, a plot twist the
 * match's walk turning at half time (kickoff, one side ahead at half time, the other winning at full time). Used on
 * the filter plates, the day tabs and the match card; the row itself draws the same thing on its usual line.
 */
export function KindGlyph({ kind, size = 16 }: { kind: Kind; size?: number }) {
  return (
    <svg className="kind-glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      {kind === 'twist' ? (
        <>
          <circle cx="8" cy="1.9" r="1.15" fill="currentColor" opacity=".55" />
          <polyline
            points="8,1.9 3.3,7.6 12.4,13.3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon points="3.3,5.7 5.2,7.6 3.3,9.5 1.4,7.6" fill="currentColor" opacity=".7" />
          <polygon points="12.4,10.6 15.1,13.3 12.4,16 9.7,13.3" fill="currentColor" className="kind-glyph-ft" />
        </>
      ) : kind === 'solid' ? (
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
