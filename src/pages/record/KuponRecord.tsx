import type { KuponReplayRow, MatchdayData } from '../../lib/football'
import { KUPON_TARGETS, kuponRecord } from '../../lib/kupons'
import { windowOf } from '../../lib/record'
import { KuponDays } from './KuponDays'

/** Settled Kupons on the site before their own line is judged, like a range under 200 matches. */
export const KUPON_LIVE_MIN = 100

export interface Line {
  label: string
  said: number
  happened: number
  slips: number
  early: boolean
}

const fmt = (v: number) => v.toFixed(1)
const era = (s: string) => `${s.slice(0, 4)}–${s.slice(-2)}`
const signed = (gap: number) => `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}`

/** One line of a ledger: said, happened, how far off when past its window, how many. `unit` names what was counted. */
export function Row({ line, unit = 'Kupon' }: { line: Line; unit?: string }) {
  const gap = line.happened - line.said
  const off = !line.early && Math.abs(gap) > windowOf(line.said) + 1e-9
  const label =
    `${line.label}: said ${fmt(line.said)}%, happened ${fmt(line.happened)}%, ${line.slips.toLocaleString('en-US')} ${unit}${line.slips === 1 ? '' : 's'}` +
    (line.early ? ', too early' : off ? `, off by ${Math.abs(gap).toFixed(1)} points` : ', on the mark')
  return (
    <li className={`rc-kp-row rc-lgrid${line.early ? ' rc-early' : ''}`} aria-label={label}>
      <span className="rc-g" aria-hidden="true">
        <svg className="rc-glyph" viewBox="-8 -8 16 16">
          {line.early ? <circle r={2.6} className="rc-glyph-early" /> : <circle r={Math.min(7, 1.5 + Math.sqrt(line.slips) * 0.1)} />}
        </svg>
      </span>
      <span className="rc-b num">{line.label}</span>
      <span className="rc-s num">
        {fmt(line.said)}
        <small>%</small>
      </span>
      <span className="rc-h num">
        {fmt(line.happened)}
        <small>%</small>
      </span>
      <span className="rc-o num">{off ? signed(gap) : ''}</span>
      <span className="rc-m num">
        {line.slips.toLocaleString('en-US')}
        {line.early ? <em>too early</em> : null}
      </span>
    </li>
  )
}

/**
 * The Kupons' record per target, as "said X%, happened Y%": the slips the engine would have made on every matchday
 * of the blind seasons and the older ones, then the site's own settled Kupons once there are any; under them, the
 * site's own Kupons day by day on the day's clock.
 */
export function KuponRecord({ data, now }: { data: MatchdayData; now: number }) {
  const replay = data.kupon_record_2014_26 ?? []
  if (!replay.length) return null
  const live = kuponRecord(data.kupons ?? [], now)
  const eraLine = (r: KuponReplayRow): Line => ({ label: era(r.seasons), said: r.said, happened: r.happened, slips: r.slips, early: false })
  return (
    <section className="rc-kp" aria-labelledby="rc-kp-title">
      <h2 id="rc-kp-title">Kupons</h2>
      <div className="rc-kp-grid">
        {KUPON_TARGETS.map((target) => {
          const rows = replay.filter((r) => r.target === target).sort((a, b) => (a.era === 'blind' ? -1 : b.era === 'blind' ? 1 : 0))
          const mine = live.find((r) => r.target === target)
          const lines = rows.map(eraLine)
          if (mine?.settled)
            lines.unshift({ label: 'Live', said: mine.said, happened: mine.happened, slips: mine.settled, early: mine.settled < KUPON_LIVE_MIN })
          return (
            <div key={target} className="rc-ledger rc-kp-ledger">
              <h3 className="rc-kp-name">
                Kupon<b className="num">{target}+</b>
              </h3>
              <div className="rc-lhead rc-lgrid" aria-hidden="true">
                <span />
                <span />
                <span>said</span>
                <span>happened</span>
                <span>off</span>
                <span>Kupons</span>
              </div>
              <ol aria-label={`Kupon ${target}+`}>
                {lines.map((l) => (
                  <Row key={l.label} line={l} />
                ))}
              </ol>
            </div>
          )
        })}
      </div>
      <KuponDays data={data} now={now} />
    </section>
  )
}
