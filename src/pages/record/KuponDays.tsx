import { useId } from 'react'
import type { MatchdayData } from '../../lib/football'
import { kickoffOf, targetsOf, kuponView, routeOf, type KuponRoute, type KuponView } from '../../lib/kupons'
import { clockOf } from '../../lib/matchday'

/**
 * The site's own Kupons, day by day, each as a route on the day's clock: flat while a leg plays, a step up at a landed
 * leg's full time, flat to the break and no further on a lost one, with its one cross. A landed route ends in a green
 * dot with light under it. The total stands at the right, muted when lost.
 */

/** The clock drawn: 12:00 to 01:00 the next morning, in hours. */
const C0 = 12
const C1 = 25
const TICKS = [12, 15, 18, 21, 24]
/** Log odds from 1 to 14, so every target (3.6+ to 12+) reads on one ruler. */
const YMAX = Math.log(14)
const W = 300
const H = 40

const hoursOf = (at: number, timeZone?: string) => {
  const [h, m] = clockOf(at, timeZone).split(':').map(Number)
  // Past midnight still belongs to the evening it started.
  return (h < 6 ? h + 24 : h) + m / 60
}
const xOf = (at: number, timeZone?: string) => ((Math.min(C1, Math.max(C0, hoursOf(at, timeZone))) - C0) / (C1 - C0)) * W
const yOf = (odds: number) => H - 4 - (Math.min(YMAX, Math.log(Math.max(1, odds))) / YMAX) * (H - 8)
const pctX = (x: number) => `${((x / W) * 100).toFixed(2)}%`

const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })
const dayName = (day: string) => `${WEEKDAY.format(Date.parse(`${day}T12:00:00Z`))} ${Number(day.slice(8))}`

function Route({ route, timeZone }: { route: KuponRoute; timeZone?: string }) {
  const lamp = useId()
  const pts = route.points.map((p) => `${xOf(p.at, timeZone).toFixed(1)},${yOf(p.odds).toFixed(1)}`)
  const line = `M${pts.join(' L')}`
  const ex = xOf(route.end.at, timeZone)
  const ey = yOf(route.end.odds)
  const landed = route.end.state === 'landed'
  const base = yOf(1).toFixed(1)
  return (
    <span className="rc-kr-route">
      <svg className="rc-kr-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        {landed ? (
          <>
            <defs>
              <linearGradient id={lamp} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className="rc-kr-lamp-a" />
                <stop offset="1" className="rc-kr-lamp-b" />
              </linearGradient>
            </defs>
            <path
              className="rc-kr-light"
              fill={`url(#${CSS.escape(lamp)})`}
              d={`${line} V${base} H${xOf(route.points[0].at, timeZone).toFixed(1)} Z`}
            />
          </>
        ) : null}
        <path className="rc-kr-ink" d={line} />
      </svg>
      {route.end.state === 'lost' ? (
        <svg className="rc-kr-mk rc-kr-x" viewBox="0 0 12 12" style={{ left: pctX(ex), top: `${ey}px` }} aria-hidden="true">
          <path d="M2 2l8 8M10 2l-8 8" />
        </svg>
      ) : (
        <i className={`rc-kr-mk rc-kr-dot rc-kr-${route.end.state}`} style={{ left: pctX(ex), top: `${ey}px` }} aria-hidden="true" />
      )}
    </span>
  )
}

const WORD = { landed: 'landed', lost: 'lost', live: 'in play' } as const

export function KuponDays({ data, now, timeZone }: { data: MatchdayData; now: number; timeZone?: string }) {
  const results = new Map(data.matches.map((m) => [m.id, m.result]))
  const rows = (data.kupons ?? [])
    .map((k) => {
      const view = kuponView(k, now, (id) => results.get(id))
      return { view, route: routeOf(view, now) }
    })
    .filter((r): r is { view: KuponView; route: KuponRoute } => r.route !== null)
  if (!rows.length) return null
  const days = [...new Set(rows.map((r) => r.view.kupon.day))].sort().reverse()
  return (
    <div className="rc-kr" role="group" aria-label="Kupons by day">
      <div className="rc-kr-row rc-kr-axis" aria-hidden="true">
        <span />
        <span className="rc-kr-ticks">
          {TICKS.map((h) => (
            <span key={h} className="num" style={{ left: `${(((h - C0) / (C1 - C0)) * 100).toFixed(2)}%` }}>
              {h === 24 ? '00' : h}
            </span>
          ))}
        </span>
        <span />
      </div>
      {days.map((day) => (
        <div key={day} className="rc-kr-day">
          {targetsOf(rows.filter((r) => r.view.kupon.day === day).map((r) => r.view.kupon)).map((t) => rows.find((r) => r.view.kupon.day === day && r.view.kupon.target === t))
            .filter((r) => r !== undefined)
            .map(({ view, route }, i) => {
              const k = view.kupon
              const broke = view.lostAt >= 0 ? view.legs[view.lostAt].leg : null
              const label = `${dayName(day)}, Kupon ${k.target}+, ${k.odds.toFixed(2)}, ${WORD[route.end.state]}${broke ? ` on ${broke.home.short} v ${broke.away.short} at ${clockOf(kickoffOf(broke), timeZone)}` : ''}`
              return (
                <div key={k.target} className={`rc-kr-row rc-kr-${route.end.state}`} role="img" aria-label={label}>
                  <span className="rc-kr-d">
                    {i === 0 ? <b>{dayName(day)}</b> : null}
                    <span className="num">{k.target}+</span>
                  </span>
                  <Route route={route} timeZone={timeZone} />
                  <span className="rc-kr-o num">{k.odds.toFixed(2)}</span>
                </div>
              )
            })}
        </div>
      ))}
    </div>
  )
}
