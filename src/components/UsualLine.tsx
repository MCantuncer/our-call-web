import { X } from '@phosphor-icons/react'
import type { CSSProperties, ReactNode } from 'react'

/** The scale stops here so a very bold belief does not run off the cell. Tenths of the usual rate past it. */
const MIN_AT = -2.2
const MAX_AT = 14.6
const clamp = (at: number) => Math.max(MIN_AT, Math.min(MAX_AT, at))

/**
 * One row's piece of the usual line. The upright line is how often this happens in the league, the faint one 1.3
 * times that, where a bold belief starts, and the dot is our chance. A call fills from the faint line to the dot with
 * a beam; "No call" leaves a hollow ring where we are.
 * Once a call is settled the dot says what happened: a green dot if it landed, a coral cross if it didn't, and the
 * beam dims. The cells of a list line up, so the lines run unbroken down the day.
 */
export function UsualLine({
  at,
  isCall,
  outcome,
  children,
}: {
  /** From `lineAt`: 0 on the usual line, 3 at 1.3 times usual. */
  at: number
  isCall: boolean
  outcome?: 'landed' | 'missed'
  children?: ReactNode
}) {
  const g = clamp(at)
  const thread: CSSProperties = isCall
    ? ({ '--a': 0, '--b': 3 } as CSSProperties)
    : ({ '--a': Math.min(g, 0), '--b': Math.max(g, 0) } as CSSProperties)
  let mark
  if (!isCall) mark = <i className="usual-line-ring" />
  else if (outcome === 'landed') mark = <i className="usual-line-landed" />
  else if (outcome === 'missed')
    mark = (
      <i className="usual-line-missed">
        <X size={13} weight="bold" />
      </i>
    )
  else mark = <i className="usual-line-dot" />
  return (
    <span className={outcome ? 'usual-line usual-line-settled' : 'usual-line'} style={{ '--g': g } as CSSProperties} aria-hidden="true">
      <i className="usual-line-thread" style={thread} />
      {isCall ? <i className="usual-line-beam" /> : null}
      {mark}
      {children}
    </span>
  )
}
