import { SoccerBall, X } from '@phosphor-icons/react'
import { minuteWords, pct, type Alert } from '../lib/goalwatch/live'
import './GoalAlert.css'

/**
 * A goal alert, in plain words (Can, 7 Dec 2026: marks alone were not understood):
 *   ⚽ Goal alert  by full time
 *      84%  usual 77%  at 49′, 2–1
 *      ○ waiting for a goal  |  ● Goal at 76′  |  ✕ No goal
 * Frozen as it fired; only the last line ever changes. An open alert carries the lamp's light.
 */
export function GoalAlert({ alert }: { alert: Alert }) {
  const half = alert.target === 'ht' || alert.minute <= 45 ? 1 : 2
  return (
    <span className={`ga ga-${alert.outcome}`} aria-hidden="true">
      <span className="ga-head">
        <SoccerBall size={15} />
        <b>Goal alert</b>
        <span className="ga-target">{alert.target === 'ht' ? 'by half time' : 'by full time'}</span>
      </span>
      <span className="ga-body">
        <b className="num">
          {pct(alert.said)}
          <small>%</small>
        </b>
        <span className="ga-usual">
          usual <span className="num">{pct(alert.usual)}%</span>
        </span>
        <span className="ga-at">
          at <span className="num">{minuteWords(alert.minute, half)}</span>,{' '}
          <span className="num">
            {alert.score[0]}–{alert.score[1]}
          </span>
        </span>
      </span>
      <span className="ga-foot">
        <GoalOutcome alert={alert} />
      </span>
    </span>
  )
}

export function GoalOutcome({ alert }: { alert: Alert }) {
  if (alert.outcome === 'open')
    return (
      <span className="ga-out ga-out-open">
        <i />
        waiting for a goal
      </span>
    )
  if (alert.outcome === 'missed')
    return (
      <span className="ga-out ga-out-missed">
        <X size={13} weight="bold" />
        No goal
      </span>
    )
  const m = alert.goalMinute
  return (
    <span className="ga-out ga-out-landed">
      <i />
      {m !== undefined && m >= 0 ? (
        <>
          Goal at <span className="num">{minuteWords(m, alert.goalHalf ?? 2)}</span>
        </>
      ) : (
        'Goal'
      )}
    </span>
  )
}

/** A red card: the card itself, small and upright; two or more carry their count. */
export function RedCard({ n }: { n: number }) {
  if (!n) return null
  return (
    <span className="ga-red" aria-hidden="true">
      <i />
      {n > 1 ? <span className="num">{n}</span> : null}
    </span>
  )
}
