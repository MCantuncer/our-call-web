import { useMemo, useState } from 'react'
import { BetGlyph } from '../../components/BetGlyph'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { NeedLine } from '../../components/NeedLine'
import { PEN_BUDGET, PenStrike } from '../../components/Pen'
import { betWords } from '../../lib/betWords'
import { backs, shownGap } from '../../lib/bets'
import type { MatchdayData } from '../../lib/football'
import { clockOf, dateOf, daysOf, kickoffGroups, leaguesOf, nowSlot, openingDay } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { hrefOf, matchHref } from '../../lib/route'
import type { MatchView } from '../../lib/sample'
import '../../components/marks.css'
import './Matchday.css'

const pct = (x: number) => Math.round(x * 100)

function Row({ view, penOk }: { view: MatchView; penOk: boolean }) {
  const { codes } = useNotation()
  const { match, answer } = view
  const call = answer.call
  const near = answer.nearest
  const lit = call ? backs(call.kind) : null
  const grid = match.ours.score_grid_home_rows_away_cols_0to4

  let answerCell
  if (call) {
    const words = betWords(call.kind, match, codes)
    answerCell = (
      <span className="md-call" aria-label={`${words} at ${call.odds.toFixed(2)}, ours ${pct(call.ours)}%`}>
        <span className="md-bet">
          <BetGlyph kind={call.kind} grid={grid} size={24} />
          <span>
            <BetName kind={call.kind} match={match} />
          </span>
        </span>
        <span className="md-fig">
          <span className="md-odds num">{call.odds.toFixed(2)}</span>
          <span className="md-ours num">
            {pct(call.ours)}
            <span className="md-pc">%</span>
          </span>
        </span>
      </span>
    )
  } else if (near?.vetoed && penOk && near.recordHappened !== null) {
    // The record corrects us: ours struck through, what happened to bets like it written by hand.
    answerCell = (
      <span
        className="md-call"
        aria-label={`No bet. ${betWords(near.kind, match, codes)}: ours ${pct(near.ours)}%, but bets like it happened ${pct(near.recordHappened)}%, under the ${pct(near.need)}% the odds need`}
      >
        <span className="md-nobet">No bet</span>
        <span className="md-bet">
          <BetName kind={near.kind} match={match} />
          <span className="md-corr">
            <span className="md-was num">
              {pct(near.ours)}%<PenStrike width={26} />
            </span>
            <span className="md-hand num">{pct(near.recordHappened)}%</span>
          </span>
        </span>
      </span>
    )
  } else {
    answerCell = <span className="md-nobet">No bet</span>
  }

  return (
    <li className={call ? 'md-row md-grid' : 'md-row md-grid md-row-nobet'}>
      <a className="md-open" href={matchHref(match.id)} aria-label={`${match.home.short} v ${match.away.short}`} />
      <span className="md-crests">
        <Crest club={match.home} lit={lit === 'home'} />
        <Crest club={match.away} lit={lit === 'away'} />
      </span>
      <span className="md-names">
        <span className="md-name">{match.home.short}</span>
        <span className="md-name">{match.away.short}</span>
      </span>
      {call ? <NeedLine gap={call.gap} isCall /> : <NeedLine gap={near ? shownGap(near) : -2.2} isCall={false} />}
      <span className="md-answer">{answerCell}</span>
    </li>
  )
}

/** The first screen: the day's matches on one timeline, with the answer for each at a glance. */
export function Matchday({
  data,
  views,
  now,
  day: routeDay,
  timeZone,
}: {
  data: MatchdayData
  views: Map<string, MatchView>
  now: number
  /** The day in the address, when there is one. */
  day?: string
  timeZone?: string
}) {
  const days = useMemo(() => daysOf(data.matches, timeZone), [data, timeZone])
  const [league, setLeague] = useState<string | null>(null)
  const day = days.find((d) => d.date === routeDay) ?? openingDay(days, now, timeZone) ?? days[0]

  if (!day) return null

  const leagues = leaguesOf(day.matches)
  const shown = league ? day.matches.filter((m) => m.league === league) : day.matches
  const groups = kickoffGroups(shown)
  const slot = nowSlot(groups, day, now, timeZone)
  const today = dateOf(now, timeZone)
  const callsOn = (matches: typeof day.matches) => matches.filter((m) => views.get(m.id)?.answer.call).length

  // The pen corrects at most PEN_BUDGET figures on the page, top to bottom.
  let pens = 0
  const penFor = (view: MatchView) => {
    const wants = !view.answer.call && Boolean(view.answer.nearest?.vetoed)
    if (!wants || pens >= PEN_BUDGET) return false
    pens++
    return true
  }

  const nowLine = (
    <li className="md-now md-grid" key="now">
      <span className="md-now-label">
        Now <b className="num">{clockOf(now, timeZone)}</b>
      </span>
      <span className="md-now-rule" aria-hidden="true" />
      <span className="need-line md-line-only" aria-hidden="true" />
    </li>
  )

  return (
    <div className="md">
      <header className="md-head">
        <h1>Matchday</h1>
        <p className="md-asof">
          lines as of <b className="num">{clockOf(Date.parse(data.lines_as_of), timeZone)}</b>
        </p>
      </header>

      <div className="md-days" role="tablist" aria-label="Match days">
        {days.map((d) => {
          const selected = d.date === day.date
          return (
            <button
              key={d.date}
              type="button"
              role="tab"
              aria-selected={selected}
              className="md-day"
              onClick={() => {
                // The day lives in the address (so Back from a match returns to it) without adding a history step.
                window.location.replace(hrefOf('matchday', d.date))
                setLeague(null)
              }}
            >
              <span className="md-day-name">
                {d.date === today ? <i className="md-today" aria-label="Today" /> : null}
                {d.weekday} <span className="num">{d.day}</span>
              </span>
              <small>
                <span className="num">{callsOn(d.matches)}</span> bets in <span className="num">{d.matches.length}</span>
              </small>
            </button>
          )
        })}
      </div>

      <div className="md-leagues" role="group" aria-label="Leagues">
        <button type="button" aria-pressed={league === null} onClick={() => setLeague(null)}>
          All <span className="num">{day.matches.length}</span>
        </button>
        {leagues.map((l) => (
          <button key={l.league} type="button" aria-pressed={league === l.league} onClick={() => setLeague(l.league)}>
            {l.league} <span className="num">{l.count}</span>
          </button>
        ))}
      </div>

      <div className="md-colhead md-grid" aria-hidden="true">
        <span />
        <span />
        <span className="need-line md-line-only">
          <span className="md-needs">needs</span>
          <span className="md-plus3 num">+3</span>
        </span>
        <span className="md-src">
          <b>{data.odds_source}</b> · ours
        </span>
      </div>

      <ol className="md-list">
        {groups.flatMap((g, i) => [
          ...(slot === i ? [nowLine] : []),
          <li className="md-channel md-grid" key={`ko-${g.kickoff}`}>
            <span className="md-ko num">{clockOf(g.kickoff, timeZone)}</span>
            <span className="need-line md-line-only" aria-hidden="true" />
          </li>,
          ...g.matches.map((m) => {
            const view = views.get(m.id)
            return view ? <Row key={m.id} view={view} penOk={penFor(view)} /> : null
          }),
        ])}
        {slot === groups.length ? nowLine : null}
      </ol>
    </div>
  )
}
