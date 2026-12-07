import { SealCheck } from '@phosphor-icons/react'
import { GoalAlert } from '../../components/GoalAlert'
import { Pulse } from '../../components/Pulse'
import { pct, watchWords, type MatchWatch } from '../../lib/goalwatch/live'
import { pulseOf } from '../../lib/goalwatch/pulse'
import './GoalWatch.css'

/** How the alert rules did in the blind test (2021-26, first alert per match). The Record's Goal Watch tab replaces it. */
const BLIND = {
  ht: { name: 'Half time', said: 68, happened: 68, usual: 57 },
  ft: { name: 'Full time', said: 77, happened: 77, usual: 69 },
  late: { name: 'Late full time', said: 55, happened: 54, usual: 45 },
  win: { name: 'Win from here', said: 49, happened: 54, usual: 31 },
  n10: { name: 'Next 10 minutes', said: 37, happened: 36, usual: 26 },
} as const

/**
 * Goal watch on the match card: the chances that count now against their usual, the chart of the whole match with its
 * key, and every alert in words under it. Nothing shows before the feed's first word on the match.
 */
export function GoalWatch({ watch, now, names }: { watch: MatchWatch; now: number; names: readonly [string, string] }) {
  const pulse = pulseOf(watch, now)
  const open = watch.alerts.some((a) => a.outcome === 'open')
  const newest = watch.alerts[watch.alerts.length - 1]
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
      {newest ? (
        <p className="gw-card-record">
          <SealCheck size={16} aria-hidden="true" />
          <span>
            {BLIND[newest.rule].name} alerts in the blind test: said <b className="num">{BLIND[newest.rule].said}%</b>, happened{' '}
            <b className="num">{BLIND[newest.rule].happened}%</b> · usual <span className="num">{BLIND[newest.rule].usual}%</span>
          </span>
        </p>
      ) : null}
    </section>
  )
}
