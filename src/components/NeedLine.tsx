import type { CSSProperties, ReactNode } from 'react'

/** The scale stops here so a long shot's gap does not run off the cell. Points past the need. */
const MIN_GAP = -2.2
const MAX_GAP = 14.6
const clampGap = (gap: number) => Math.max(MIN_GAP, Math.min(MAX_GAP, gap))

/**
 * One row's piece of the need line. The upright line is what the odds need, the faint one +3, and the dot is our
 * chance. A call fills from +3 to the dot with a beam; "No bet" leaves a hollow ring where we are.
 * The cells of a list line up, so the lines run unbroken down the day.
 */
export function NeedLine({ gap, isCall, children }: { gap: number; isCall: boolean; children?: ReactNode }) {
  const g = clampGap(gap)
  const thread: CSSProperties = isCall
    ? ({ '--a': 0, '--b': 3 } as CSSProperties)
    : ({ '--a': Math.min(g, 0), '--b': Math.max(g, 0) } as CSSProperties)
  return (
    <span className="need-line" style={{ '--g': g } as CSSProperties} aria-hidden="true">
      <i className="need-line-thread" style={thread} />
      {isCall ? <i className="need-line-beam" /> : null}
      <i className={isCall ? 'need-line-dot' : 'need-line-ring'} />
      {children}
    </span>
  )
}
