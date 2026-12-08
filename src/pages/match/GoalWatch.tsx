import { SealCheck } from '@phosphor-icons/react'
import { GoalAlert } from '../../components/GoalAlert'
import { Pulse } from '../../components/Pulse'
import { pct, watchWords, type MatchWatch } from '../../lib/goalwatch/live'
import { BLIND, BLIND_CUPS } from '../../lib/goalwatch/blind'
import { CUP, LEAGUE, type Rule } from '../../lib/goalwatch/model'
import { pulseOf } from '../../lib/goalwatch/pulse'
import './GoalWatch.css'

/** The rule's short name on the card; its blind-test numbers (2021-26, first alert per match) are the Record's. */
const CARD_NAME: Record<Rule, string> = {
  ht: 'Half time',
  ft: 'Full time',
  late: 'Late full time',
  win: 'Win from here',
  n10: 'Next 10 minutes',
}

/**
 * Goal watch on the match card: the chances that count now against their usual, the chart of the whole match with its
 * key, and every alert in words under it. Nothing shows before the feed's first word on the match.
 */
export function GoalWatch({ watch, now, names }: { watch: MatchWatch; now: number; names: readonly [string, string] }) {
  const pulse = pulseOf(watch, now)
  const open = watch.alerts.some((a) => a.outcome === 'open')
  const newest = watch.alerts[watch.alerts.length - 1]
  const cup = LEAGUE[watch.league] === CUP
  const blind = newest ? ((cup ? BLIND_CUPS[newest.rule] : undefined) ?? BLIND[newest.rule]) : null
  const quiet = pulse.phase === 'stalled' || pulse.phase === 'ht'

  return (
    <section className={`gw-card gw-card-${pulse.phase}${open ? ' gw-card-fired' : ''}`} aria-label={watchWords(watch, now, names)}>
      <div className="gw-card-head" aria-hidden="true">
        {pulse.chances.length ? (
          <div className="gw-card-chances">
            {pulse.chances.map((c) => (
              <p key={c.target} className={quiet ? 'gw-card-chance gw-card-chance-quiet' : 'gw-card-chance'}>
                <small>{c.target === 'ht' ? 'Goal by half time' : 'Goal by full time'}</small>
                <span className="gw-card-figs">
                  <b className="num">
                    {pct(c.said)}
                    <span className="gw-pc">%</span>
                  </b>
                  <span className="gw-card-usual">
                    usual <span className="num">{pct(c.usual)}%</span>
                  </span>
                </span>
              </p>
            ))}
            {pulse.next10 ? (
              <p className={quiet ? 'gw-card-chance gw-card-chance-quiet' : 'gw-card-chance'}>
                <small>Goal in the next 10 minutes</small>
                <span className="gw-card-figs">
                  <b className="num">
                    {pct(pulse.next10.said)}
                    <span className="gw-pc">%</span>
                  </b>
                  <span className="gw-card-usual">
                    usual <span className="num">{pct(pulse.next10.usual)}%</span>
                  </span>
                </span>
              </p>
            ) : null}
            {pulse.win ? (
              <p className="gw-card-win">
                <small>Who wins from here</small>
                {([0, 1, 2] as const).map((i) => (
                  <span key={i} className="gw-card-side">
                    <span className="gw-card-side-name">{i === 0 ? names[0] : i === 1 ? 'Draw' : names[1]}</span>
                    <b className="num">
                      {pct(pulse.win!.ours[i])}
                      <span className="gw-pc">%</span>
                    </b>
                    <span className="gw-card-usual">
                      usual <span className="num">{pct(pulse.win!.usual[i])}%</span>
                    </span>
                  </span>
                ))}
              </p>
            ) : null}
          </div>
        ) : (
          <p className="gw-card-title">Goal watch</p>
        )}
        {pulse.age ? (
          <p className="gw-card-age">
            last moved <span className="num">{pulse.age}</span> min ago
          </p>
        ) : null}
      </div>
      <p className="gw-legend" aria-hidden="true">
        <span className="gw-legend-ours">our chance of a goal</span>
        <span className="gw-legend-usual">usual</span>
      </p>
      <Pulse pulse={pulse} />
      {watch.alerts.length ? (
        <div className="gw-card-alerts">
          {[...watch.alerts].reverse().map((a) => (
            <GoalAlert key={a.target} alert={a} names={names} />
          ))}
        </div>
      ) : null}
      {newest && blind ? (
        <p className="gw-card-record">
          <SealCheck size={16} aria-hidden="true" />
          <span>
            {CARD_NAME[newest.rule]} alerts in the blind test{cup ? ' (European cups)' : ''}: said{' '}
            <b className="num">{Math.round(blind.said)}%</b>, happened <b className="num">{Math.round(blind.happened)}%</b> · usual{' '}
            <span className="num">{Math.round(blind.usual)}%</span>
          </span>
        </p>
      ) : null}
    </section>
  )
}
