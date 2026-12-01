import { Fragment } from 'react'
import type { LossFact, LossLine as Line } from '../lib/lossLine'
import './LossLine.css'

/** A pair in home-away order: our side's figure in full ink, theirs muted (weight shows the gap, never hue). */
function Pair({ values, ours }: { values: [string, string]; ours: 0 | 1 | null }) {
  const cls = (i: 0 | 1) => (ours === null ? 'lx-n' : ours === i ? 'lx-o' : 'lx-t')
  return (
    <span className="num">
      <span className={cls(0)}>{values[0]}</span>–<span className={cls(1)}>{values[1]}</span>
    </span>
  )
}

function Fact({ fact }: { fact: LossFact }) {
  switch (fact.type) {
    case 'red':
      return (
        <>
          <i className="lx-card" />
          {fact.club} red card <span className="num">{fact.min}′</span>
        </>
      )
    case 'pen':
      return (
        <>
          {fact.club} penalty <span className="num">{fact.min}′</span>
        </>
      )
    case 'pair':
      return (
        <>
          {fact.label} <Pair values={fact.values} ours={fact.ours} />
        </>
      )
    case 'goals':
      return (
        <>
          {fact.label} <span className="num lx-o">{fact.value}</span>
        </>
      )
    case 'line':
      return (
        <>
          {fact.label} <span className="num">{fact.value}</span>
        </>
      )
  }
}

/** How a lost call was lost: one or two facts from the match, under the call. */
export function LossLine({ line, className = '' }: { line: Line; className?: string }) {
  return (
    <span className={`lx-line ${className}`.trim()} aria-label={`How it was lost: ${line.words}`} role="note">
      {line.facts.map((fact, i) => (
        <Fragment key={i}>
          {i ? (
            <span className="lx-sep" aria-hidden="true">
              ·
            </span>
          ) : null}
          <span className="lx-f" aria-hidden="true">
            <Fact fact={fact} />
          </span>
        </Fragment>
      ))}
    </span>
  )
}
