import { KindGlyph } from '../../components/KindGlyph'
import { landed } from '../../lib/bets'
import type { MatchdayData } from '../../lib/football'
import type { MatchView } from '../../lib/views'
import { Row, type Line } from './KuponRecord'

/** Settled plot twists on the site before their own line is judged: at ~1 a week, a long wait, said so plainly. */
export const TWIST_LIVE_MIN = 100

const era = (s: string) => `${s.slice(0, 4)}–${s.slice(-2)}`

/**
 * The plot twists' record as "said X%, happened Y%": blind (2021-26) and older (2014-21), on the chances the site
 * shows, then the site's own settled twists once there are any. Rare by design, so about 1 in 20 is the point.
 */
export function TwistRecord({ data, views }: { data: MatchdayData; views?: Map<string, MatchView> }) {
  const rec = data.plot_twist_record_2014_26
  if (!rec) return null
  const lines: Line[] = [
    { label: era(rec.seasons), said: rec.blind.said, happened: rec.blind.happened, slips: rec.blind.matches, early: false },
    { label: era(rec.older_seasons), said: rec.older.said, happened: rec.older.happened, slips: rec.older.matches, early: false },
  ]
  const settled = data.matches.flatMap((m) => {
    const t = views?.get(m.id)?.answer.plotTwist
    return t && m.result ? [{ said: t.ours, hit: landed(t.kind, m.result) }] : []
  })
  if (settled.length)
    lines.unshift({
      label: 'Live',
      said: (100 * settled.reduce((s, t) => s + t.said, 0)) / settled.length,
      happened: (100 * settled.filter((t) => t.hit).length) / settled.length,
      slips: settled.length,
      early: settled.length < TWIST_LIVE_MIN,
    })
  return (
    <section className="rc-kp rc-tw" aria-labelledby="rc-tw-title">
      <h2 id="rc-tw-title" className="rc-tw-title">
        <KindGlyph kind="twist" size={18} />
        Plot twists
      </h2>
      <div className="rc-ledger rc-kp-ledger">
        <div className="rc-lhead rc-lgrid" aria-hidden="true">
          <span />
          <span />
          <span>said</span>
          <span>happened</span>
          <span>off</span>
          <span>twists</span>
        </div>
        <ol aria-label="Plot twists">
          {lines.map((l) => (
            <Row key={l.label} line={l} unit="plot twist" />
          ))}
        </ol>
      </div>
    </section>
  )
}
