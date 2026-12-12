import { SoccerBall, Trophy, X } from '@phosphor-icons/react'
import { minuteWords, pct, type Alert } from '../lib/goalwatch/live'
import './GoalAlert.css'

/**
 * An alert, in plain words (Can, 7 Dec 2026: marks alone were not understood). A goal by half or full time, a goal in
 * the next 10 minutes, or a side to win from here:
 *   ⚽ Goal alert  by full time
 *      84%  usual 77%  at 49′, 2–1
 *      ○ waiting for a goal  |  ● Goal at 76′  |  ✕ No goal
 * Frozen as it fired; only the last line ever changes. An open alert carries the lamp's light.
 */
export function GoalAlert({ alert, names }: { alert: Alert; names?: readonly [string, string] }) {
  const half = alert.target === 'ht' || alert.minute <= 45 ? 1 : 2
  const team = alert.side ? (names?.[alert.side === 'home' ? 0 : 1] ?? (alert.side === 'home' ? 'Home' : 'Away')) : ''
  return (
    <span className={`ga ga-${alert.outcome}`} aria-hidden="true">
      <span className="ga-head">
        {alert.target === 'win' ? <Trophy size={15} /> : <SoccerBall size={15} />}
        {alert.target === 'win' ? (
          <>
            <b>{team} to win</b>
            <span className="ga-target">from here</span>
          </>
        ) : (
          <>
            <b>Goal alert</b>
            <span className="ga-target">{TARGET_WORDS[alert.target]}</span>
          </>
        )}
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
        <GoalOutcome alert={alert} team={team} />
      </span>
    </span>
  )
}

/**
 * The same alert as one line, for the Matchday board, where a box made the row three times taller and pushed the
 * calls apart (Can, 12 Dec 2026). An open alert keeps its figures and the lamp's colour; a settled one keeps only what
 * it said and how it ended. The match card and the Record keep the full box.
 *   ⚽ Goal alert by half time  71%  usual 63%  at 15′, 0–0  ○ waiting for a goal
 *   ⚽ Goal alert by half time  72%  ● Goal at 36′
 */
export function GoalAlertLine({ alert, names }: { alert: Alert; names?: readonly [string, string] }) {
  const half = alert.target === 'ht' || alert.minute <= 45 ? 1 : 2
  const team = alert.side ? (names?.[alert.side === 'home' ? 0 : 1] ?? (alert.side === 'home' ? 'Home' : 'Away')) : ''
  const open = alert.outcome === 'open'
  return (
    <span className={`gal ga-${alert.outcome}`} aria-hidden="true">
      <span className="gal-head">
        <b>
          {alert.target === 'win' ? <Trophy size={14} /> : <SoccerBall size={14} />}
          {alert.target === 'win' ? `${team} to win` : 'Goal alert'}
        </b>
        <span className="ga-target">{TARGET_WORDS[alert.target]}</span>
      </span>
      <b className="gal-said num">
        {pct(alert.said)}
        <small>%</small>
      </b>
      {open ? (
        <>
          <span className="ga-usual">
            usual <span className="num">{pct(alert.usual)}%</span>
          </span>
          <span className="ga-at">
            at <span className="num">{minuteWords(alert.minute, half)}</span>,{' '}
            <span className="num">
              {alert.score[0]}–{alert.score[1]}
            </span>
          </span>
        </>
      ) : null}
      <GoalOutcome alert={alert} team={team} />
    </span>
  )
}

const TARGET_WORDS = {
  ht: 'by half time',
  ft: 'by full time',
  n10: 'in the next 10 minutes',
  win: 'from here',
} as const

export function GoalOutcome({ alert, team = '' }: { alert: Alert; team?: string }) {
  const half = alert.minute <= 45 ? 1 : 2
  if (alert.outcome === 'open')
    return (
      <span className="ga-out ga-out-open">
        <i />
        {alert.target === 'win' ? (
          'waiting for full time'
        ) : alert.target === 'n10' ? (
          <>
            waiting until <span className="num">{minuteWords(alert.minute + 10, half)}</span>
          </>
        ) : (
          'waiting for a goal'
        )}
      </span>
    )
  if (alert.outcome === 'missed')
    return (
      <span className="ga-out ga-out-missed">
        <X size={13} weight="bold" />
        {alert.target === 'win' ? `${team} didn’t win` : 'No goal'}
      </span>
    )
  if (alert.target === 'win')
    return (
      <span className="ga-out ga-out-landed">
        <i />
        {team} won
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
