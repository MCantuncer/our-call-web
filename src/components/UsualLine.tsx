import { X } from '@phosphor-icons/react'
import type { CSSProperties, ReactNode } from 'react'
import { PenRing } from './Pen'

/** The scale stops here so a very bold belief does not run off the cell. Tenths of the usual rate past it. */
const MIN_AT = -2.2
const MAX_AT = 14.6
const clamp = (at: number) => Math.max(MIN_AT, Math.min(MAX_AT, at))
/** A plot twist past 2.4 times usual is pinned here, its streak broken just before the head, clear of the figures. */
export const TWIST_MAX = 14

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
  air,
  ghost = false,
  mark = true,
  twist,
  children,
}: {
  /** From `lineAt`: 0 on the usual line, 3 at 1.3 times usual. */
  at: number
  isCall: boolean
  outcome?: 'landed' | 'missed'
  /** A "why not": where it lands (`at`), played from `from` (the Solid's place, or 1.3 times usual). */
  air?: { at: number; from: number; outcome?: 'landed' | 'missed' }
  /** The Solid is hidden: a small dot keeps its place. */
  ghost?: boolean
  /** False leaves the ground bare: a "why not" with no Solid and no price-too-short belief under it. */
  mark?: boolean
  /** A plot twist: a straight streak from the usual rule to a diamond at `at`, on its own track under the ground. */
  twist?: { at: number; outcome?: 'landed' | 'missed' }
  children?: ReactNode
}) {
  const g = clamp(at)
  const thread: CSSProperties = isCall
    ? ({ '--a': 0, '--b': 3 } as CSSProperties)
    : ({ '--a': Math.min(g, 0), '--b': Math.max(g, 0) } as CSSProperties)
  let dot
  if (ghost) dot = <i className="usual-line-ghost" />
  else if (!mark) dot = null
  else if (!isCall) dot = <i className="usual-line-ring" />
  else if (outcome === 'landed') dot = <i className="usual-line-landed" />
  else if (outcome === 'missed')
    dot = (
      <i className="usual-line-missed">
        <X size={13} weight="bold" />
      </i>
    )
  else dot = <i className="usual-line-dot" />
  let lob = null
  if (air) {
    const from = clamp(air.from)
    const to = clamp(air.at)
    const back = to < from
    const arc = { '--from': from, '--span': Math.abs(to - from) } as CSSProperties
    lob = (
      <>
        <svg className={back ? 'usual-line-arc usual-line-arc-back' : 'usual-line-arc'} style={arc} viewBox="0 0 100 100" preserveAspectRatio="none">
          <path d="M0 100C18 -8 52 0 96 0" pathLength={1} vectorEffect="non-scaling-stroke" />
        </svg>
        <i
          className={air.outcome ? `usual-line-air usual-line-air-${air.outcome}` : 'usual-line-air'}
          style={{ '--t': to } as CSSProperties}
        />
      </>
    )
  }
  let turn = null
  if (twist) {
    const off = twist.at > TWIST_MAX
    const t = Math.max(0, Math.min(TWIST_MAX, twist.at))
    turn = (
      <span
        className={`usual-line-twist${twist.outcome ? ` usual-line-twist-${twist.outcome}` : ''}`}
        style={{ '--t': t } as CSSProperties}
      >
        <i className="usual-line-streak" />
        {off ? <i className="usual-line-break" /> : null}
        {twist.outcome === 'landed' ? <i className="usual-line-twist-glow" /> : null}
        {twist.outcome === 'missed' ? (
          <i className="usual-line-twist-x">
            <X size={11} weight="bold" />
          </i>
        ) : (
          <i className="usual-line-twist-head" />
        )}
        {twist.outcome === 'landed' ? (
          <i className="usual-line-twist-pen">
            <PenRing radius={7} seed={11} />
          </i>
        ) : null}
      </span>
    )
  }
  return (
    <span className={outcome ? 'usual-line usual-line-settled' : 'usual-line'} style={{ '--g': g } as CSSProperties} aria-hidden="true">
      <i className="usual-line-thread" style={thread} />
      {isCall && !ghost ? <i className="usual-line-beam" /> : null}
      {dot}
      {lob}
      {turn}
      {children}
    </span>
  )
}
