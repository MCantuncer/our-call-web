import type { CSSProperties } from 'react'
import { KindGlyph } from '../../components/KindGlyph'
import { landed } from '../../lib/bets'
import type { MatchdayData } from '../../lib/football'
import type { DayScorecard as Card, Tally } from '../../lib/scorecard'
import './DayScorecard.css'

const MINUS = '−'
const signed = (x: number, digits = 2) => (x >= 0 ? '+' : MINUS) + Math.abs(x).toFixed(digits)
const share = (x: number, of: number) => `${of ? ((x / of) * 100).toFixed(2) : 0}%`

/** A landed call: a filled dot. A lost one: a cross. Marks are never links. */
function Mk({ ok, open = false }: { ok: boolean; open?: boolean }) {
  if (open)
    return (
      <svg className="sc-mk sc-open" viewBox="0 0 12 12" aria-hidden="true">
        <circle cx="6" cy="6" r="4" />
      </svg>
    )
  return ok ? (
    <svg className="sc-mk sc-ok" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="4.6" />
    </svg>
  ) : (
    <svg className="sc-mk sc-no" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.6 2.6 9.4 9.4M9.4 2.6 2.6 9.4" />
    </svg>
  )
}

function Row({ name, t }: { name: string; t: Tally }) {
  const d = t.landed - t.said
  return (
    <tr>
      <th scope="row">{name}</th>
      <td className="num">{t.shown}</td>
      <td className="num sc-said">{t.said.toFixed(2)}</td>
      <td className="num sc-hap">{t.landed}</td>
      <td className={`num sc-d ${d >= 0 ? 'sc-up' : 'sc-dn'}`}>{signed(d)}</td>
    </tr>
  )
}

/**
 * The day's scorecard on Results: the Solids lit from below (light up to what happened, a ring at what we said, the
 * pen carrying the margin), then the box score of the other kinds and the goals, the Kupons, and the leagues.
 */
export function DayScorecard({ card, data, dayLong, leaguesPlayed }: { card: Card; data: MatchdayData; dayLong: string; leaguesPlayed: number }) {
  const s = card.solids
  const delta = s.landed - s.said
  const g = card.goals
  const results = new Map(data.matches.map((m) => [m.id, m.result]))
  const kupons = card.kupons.map((k) => {
    const legs = data.kupons?.find((x) => x.day === card.day && x.target === k.target)?.legs ?? []
    return {
      ...k,
      legs: legs.map((l) => {
        const r = l.result ?? results.get(l.match)
        return r ? (landed(l.kind, r) ? 'landed' : 'lost') : 'open'
      }),
    }
  })
  const leagues = [...card.leagues].sort(
    (a, b) => b.solids.landed - b.solids.said - (a.solids.landed - a.solids.said) || a.league.localeCompare(b.league),
  )
  const line = { '--edge': share(s.landed, s.shown), '--said': share(s.said, s.shown) } as CSSProperties

  return (
    <section className="sc" aria-label={`${dayLong} scorecard`}>
      <div className="sc-fold">
        <h2>{dayLong}</h2>
        <span className="sc-meta">
          <b className="num">{card.played}</b> of <span className="num">{card.matches}</span> played
        </span>
      </div>
      <div className="sc-cols">
        {s.shown ? (
          <div className="sc-hero">
            <p className="sc-head">
              <span className="sc-big num">
                {s.landed}
                <span className="sc-of">/{s.shown}</span>
              </span>
              <span className="sc-kind">
                <KindGlyph kind="solid" size={18} />
                Solid
              </span>
            </p>
            <div
              className="sc-line"
              style={line}
              role="img"
              aria-label={`Solid: ${s.landed} of ${s.shown} happened, we said ${s.said.toFixed(2)}, ${signed(delta)}`}
            >
              <ol className="sc-slots" style={{ '--n': s.shown } as CSSProperties}>
                {Array.from({ length: s.shown }, (_, i) => (
                  <li key={i}>
                    <Mk ok={i < s.landed} />
                  </li>
                ))}
              </ol>
              <i className="sc-pool" />
              <i className="sc-floor" />
              <i className="sc-edge" />
              <i className="sc-saidbar" />
              <i className="sc-ring" />
              <span className="sc-saidlab">
                said <b className="num">{s.said.toFixed(2)}</b>
              </span>
              {delta > 0 ? (
                <svg className="sc-pen" viewBox="0 0 24 18" preserveAspectRatio="none" aria-hidden="true">
                  <path pathLength={1} d="M1.2 13.2C5 17.6 15.4 17.4 21.6 6.4" />
                  <path pathLength={1} d="M17.6 7.6 21.8 6 22.8 10.6" />
                </svg>
              ) : null}
              {/* Right of the light's edge, unless the edge is near the end: then at the end, under the floor. */}
              <span
                className={['sc-margin', 'num', delta > 0 ? '' : 'sc-margin-under', s.landed / s.shown > 0.8 ? 'sc-margin-end' : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                {signed(delta)}
              </span>
            </div>
          </div>
        ) : null}
        <div className="sc-box">
          <table className="sc-table">
            <thead>
              <tr>
                <td />
                <th scope="col">shown</th>
                <th scope="col">said</th>
                <th scope="col">happened</th>
                <td />
              </tr>
            </thead>
            <tbody>
              <Row name="Why not" t={card.whyNots} />
              {card.plotTwists.shown ? <Row name="Plot twist" t={card.plotTwists} /> : null}
              <Row name="No call" t={card.noCalls} />
              <tr className="sc-goals">
                <th scope="row">Goals</th>
                <td className="num">{card.played}</td>
                <td className="num sc-said">{g.expected.toFixed(1)}</td>
                <td className="num sc-hap">{g.scored}</td>
                <td className="num sc-d">{signed(g.scored - g.expected, 1)}</td>
              </tr>
            </tbody>
          </table>
          {kupons.length ? (
            <ul className="sc-kups" aria-label="Kupons">
              {kupons.map((k) => (
                <li
                  key={k.target}
                  className="sc-kup"
                  aria-label={`Kupon ${k.target}+: ${k.legs.join(', ')}; ${k.odds.toFixed(2)}, ours ${Math.round(k.chance * 100)}%, ${k.state}`}
                >
                  <span className="sc-kn" aria-hidden="true">
                    Kupon <b className="num">{k.target}+</b>
                  </span>
                  <span className="sc-legs" aria-hidden="true">
                    {k.legs.map((l, i) => (
                      <Mk key={i} ok={l === 'landed'} open={l === 'open'} />
                    ))}
                  </span>
                  <span className="num sc-ko" aria-hidden="true">
                    {k.odds.toFixed(2)}
                  </span>
                  <span className="num sc-kc" aria-hidden="true">
                    {Math.round(k.chance * 100)}
                    <small>%</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {leagues.length ? (
          <div className="sc-lgbox">
            <p className="sc-lghead">
              <span>Leagues</span>
              <span>
                <b className="num">{leagues.length}</b> of <span className="num">{leaguesPlayed}</span>
              </span>
            </p>
            <ol className="sc-lgs">
              {leagues.map((l) => (
                <li key={l.league}>
                  <span className="sc-ln">{l.league}</span>
                  <span className="sc-lm" role="img" aria-label={`${l.solids.landed} of ${l.solids.shown}`}>
                    {Array.from({ length: l.solids.shown }, (_, i) => (
                      <Mk key={i} ok={i < l.solids.landed} />
                    ))}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  )
}
