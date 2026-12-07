import { SoccerBall } from '@phosphor-icons/react'
import { GoalAlert } from '../../components/GoalAlert'
import { BLIND, BLIND_SEASONS, RULE_ORDER } from '../../lib/goalwatch/blind'
import { alertWords } from '../../lib/goalwatch/live'
import { liveByRule, matchName, newestFirst, type RecordEntry } from '../../lib/goalwatch/record'
import { matchHref } from '../../lib/route'
import { Row, type Line } from './KuponRecord'

/** Settled alerts of one rule on the site before its own line is judged, like the Kupons. */
export const GOAL_WATCH_LIVE_MIN = 100

const DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' })
const fmt = (v: number) => v.toFixed(1)

/**
 * The goal watch's record, as "said X%, happened Y%" per alert rule: the site's own settled alerts (too early under
 * 100) above the blind test, with the usual for those moments under each, then every settled alert, newest first.
 */
export function GoalWatchRecord({ entries, matchIds }: { entries: RecordEntry[] | null; matchIds?: ReadonlySet<string> }) {
  const live = liveByRule(entries ?? [])
  const every = newestFirst(entries ?? [])
  return (
    <section className="rc-kp rc-gw" aria-labelledby="rc-gw-title">
      <h2 id="rc-gw-title" className="rc-tw-title">
        <SoccerBall size={18} aria-hidden="true" />
        Goal watch
      </h2>
      <div className="rc-kp-grid rc-gw-grid">
        {RULE_ORDER.map((rule) => {
          const blind = BLIND[rule]
          const mine = live[rule]
          const lines: Line[] = [
            { label: BLIND_SEASONS, said: blind.said, happened: blind.happened, slips: blind.alerts, early: false },
          ]
          if (mine)
            lines.unshift({
              label: 'Live',
              said: mine.said,
              happened: mine.happened,
              slips: mine.alerts,
              early: mine.alerts < GOAL_WATCH_LIVE_MIN,
            })
          return (
            <div key={rule} className="rc-ledger rc-kp-ledger">
              <h3 className="rc-kp-name">{blind.name}</h3>
              <div className="rc-lhead rc-lgrid" aria-hidden="true">
                <span />
                <span />
                <span>said</span>
                <span>happened</span>
                <span>off</span>
                <span>alerts</span>
              </div>
              <ol aria-label={blind.name}>
                {lines.map((l) => (
                  <Row key={l.label} line={l} unit="alert" />
                ))}
              </ol>
              <p className="rc-gw-usual">
                Usual for those moments{' '}
                {mine ? (
                  <>
                    live <b className="num">{fmt(mine.usual)}%</b>,{' '}
                  </>
                ) : null}
                {BLIND_SEASONS} <b className="num">{fmt(blind.usual)}%</b>
              </p>
            </div>
          )
        })}
      </div>

      <h3 className="rc-kp-name rc-gw-every-title">Every alert on the site</h3>
      {entries === null ? (
        <p className="rc-gw-none">Loading the alerts…</p>
      ) : every.length ? (
        <ol className="rc-gw-every">
          {every.map((e) => {
            const name = matchName(e)
            const day = DAY.format(new Date(e.kickoffUtc))
            return (
              <li key={`${e.id}|${e.rule}`}>
                <span className="rc-gw-match">
                  <span className="num">{day}</span>
                  {matchIds?.has(e.id) ? <a href={matchHref(e.id)}>{name}</a> : <span>{name}</span>}
                </span>
                <GoalAlert alert={e} names={e.names} />
                <span className="sr-only">{alertWords(e, e.names)}</span>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="rc-gw-none">No alert has settled on the site yet.</p>
      )}
    </section>
  )
}
