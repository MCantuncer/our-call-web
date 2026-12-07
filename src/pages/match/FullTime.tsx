import { Check, X } from '@phosphor-icons/react'
import { HowItWent } from '../../components/HowItWent'
import { LossLine } from '../../components/LossLine'
import { backs, landed, type Bet } from '../../lib/bets'
import type { Match, Team } from '../../lib/football'
import { fmtXg, lossLine, minutesOf } from '../../lib/lossLine'
import './FullTime.css'

export type CallState = 'landed' | 'missed'

/** A coral ✕ or a green ✓ once the match is over. */
export function OutMark({ state }: { state: CallState | undefined }) {
  if (state === 'missed') return <X className="ft-x" size={12} weight="bold" aria-hidden="true" />
  if (state === 'landed') return <Check className="ft-v" size={13} weight="bold" aria-hidden="true" />
  return null
}

/** `Full time` with the card's mark where "as of" stood before kickoff. */
export function FullTimeState({ state }: { state: CallState | undefined }) {
  return (
    <span className="ft-state">
      Full time
      <OutMark state={state} />
      {state ? <span className="sr-only">{state === 'landed' ? ', it happened' : ', did not happen'}</span> : null}
    </span>
  )
}

/** The scale's right end: the largest figure rounded up to half a goal, never under 2.5, so 1.00 sits at 40%. */
const ceilOf = (values: number[]) => Math.max(2.5, Math.ceil(Math.max(...values) * 2) / 2)

/**
 * Said → happened, one row per club: our expected goals before kickoff (ring) and the match's expected goals
 * (dot), joined by a bar. The side our call backed is in full ink.
 */
export function SaidHappened({ match, ours }: { match: Match; ours: Team | null }) {
  const xg = match.facts?.xg
  if (!xg) return null
  const said = match.goals_expected
  const end = ceilOf([...said, ...xg])
  const at = (v: number) => `${((v / end) * 100).toFixed(2)}%`
  const sides: [Team, 0 | 1][] = [
    ['home', 0],
    ['away', 1],
  ]
  return (
    <div
      className="ft-db-box"
      role="img"
      aria-label={`Goals expected: ${match.home.short} said ${fmtXg(said[0])}, happened ${fmtXg(xg[0])}; ${match.away.short} said ${fmtXg(said[1])}, happened ${fmtXg(xg[1])}`}
    >
      <div className="ft-db-head" aria-hidden="true">
        <span />
        <span>said</span>
        <span />
        <span>happened</span>
      </div>
      {sides.map(([side, i]) => {
        const [lo, hi] = said[i] <= xg[i] ? [said[i], xg[i]] : [xg[i], said[i]]
        return (
          <div key={side} className={`ft-db-r${ours === side ? ' ft-db-on' : ''}`} aria-hidden="true">
            <span className="ft-db-t">
              <img src={match[side].crest} alt="" width={16} height={16} />
              <span>{match[side].short}</span>
            </span>
            <span className="num ft-db-s">{fmtXg(said[i])}</span>
            <span className="ft-db">
              <i className="ft-db-l" style={{ left: at(lo), width: `calc(${at(hi)} - ${at(lo)})` }} />
              <i className="ft-db-ring" style={{ left: at(said[i]) }} />
              <i className="ft-db-dot" style={{ left: at(xg[i]) }} />
            </span>
            <span className="num ft-db-h">{fmtXg(xg[i])}</span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * What the card adds after full time: how the first lost call was lost, said → happened per club, and the 0-90′ strip
 * with the minutes of the call it tells (the lost one, else the card's own).
 */
export function AfterFullTime({ lost, told, match }: { lost: Bet | null; told: Bet | null; match: Match }) {
  if (!match.result) return null
  const loss = lost ? lossLine(lost.kind, match) : null
  const ours = told ? backs(told.kind) : null
  const outcome = told ? (landed(told.kind, match.result) ? 'landed' : 'missed') : undefined
  return (
    <div className="ft-after">
      {loss ? <LossLine line={loss} match={match} className="ft-line" /> : null}
      <SaidHappened match={match} ours={ours} />
      <HowItWent match={match} ours={ours} minutes={told ? minutesOf(told.kind) : undefined} outcome={outcome} inset />
    </div>
  )
}
