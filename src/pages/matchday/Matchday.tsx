import { useMemo, useState } from 'react'
import { BetGlyph } from '../../components/BetGlyph'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { NeedLine } from '../../components/NeedLine'
import { PEN_BUDGET, PenRing, PenStrike } from '../../components/Pen'
import { betWords } from '../../lib/betWords'
import { backs, landed, shownGap, type Bet } from '../../lib/bets'
import type { Match, MatchdayData } from '../../lib/football'
import { clockOf, dateOf, daysOf, kickoffGroups, leaguesOf, nowSlot, openingDay } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { hrefOf, matchHref } from '../../lib/route'
import type { MatchView } from '../../lib/views'
import '../../components/marks.css'
import './Matchday.css'

const pct = (x: number) => Math.round(x * 100)

/** Did the call land? Null until the match has a result. */
const outcomeOf = (call: Bet | null, match: Match) =>
  call && match.result ? (landed(call.kind, match.result) ? 'landed' : 'missed') : undefined

function Row({ view, penOk, settled }: { view: MatchView; penOk: boolean; settled: boolean }) {
  const { codes } = useNotation()
  const { match, answer } = view
  const call = answer.call
  const near = answer.nearest
  const lit = call ? backs(call.kind) : null
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  const score = settled ? match.result?.ft : undefined
  const outcome = settled ? outcomeOf(call, match) : undefined
  const winner = score ? (score[0] > score[1] ? 0 : score[0] < score[1] ? 1 : -1) : -1

  let answerCell
  if (call) {
    const words = betWords(call.kind, match, codes)
    answerCell = (
      <span
        className="md-call"
        aria-label={`${words} at ${call.odds.toFixed(2)}, ours ${pct(call.ours)}%${outcome ? `, ${outcome === 'landed' ? 'happened' : 'did not happen'}` : ''}`}
      >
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
  } else if (!settled && near?.vetoed && penOk && near.recordHappened !== null) {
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
      <a
        className="md-open"
        href={matchHref(match.id)}
        aria-label={score ? `${match.home.short} ${score[0]}, ${match.away.short} ${score[1]}` : `${match.home.short} v ${match.away.short}`}
      />
      <span className="md-crests">
        <Crest club={match.home} lit={lit === 'home'} />
        <Crest club={match.away} lit={lit === 'away'} />
      </span>
      <span className="md-names">
        {[match.home, match.away].map((club, i) => (
          <span key={i} className={score && winner !== -1 && winner !== i ? 'md-name md-name-lost' : 'md-name'}>
            <span className="md-name-text">{club.short}</span>
            {score ? <span className="md-score num">{score[i]}</span> : null}
          </span>
        ))}
      </span>
      {call ? (
        <NeedLine gap={call.gap} isCall outcome={outcome}>
          {penOk && outcome === 'landed' ? <PenRing /> : null}
        </NeedLine>
      ) : (
        <NeedLine gap={near ? shownGap(near) : -2.2} isCall={false} />
      )}
      <span className="md-answer">{answerCell}</span>
    </li>
  )
}

/**
 * The first screen: the day's matches on one timeline, with the answer for each at a glance.
 * In `results` mode the same list shows what happened: scores, and on the line a green dot where a call landed or
 * a coral cross where it didn't, with the pen ringing the best-priced call that landed.
 */
export function Matchday({
  data,
  views,
  now,
  day: routeDay,
  timeZone,
  mode = 'upcoming',
}: {
  data: MatchdayData
  views: Map<string, MatchView>
  now: number
  /** The day in the address, when there is one. */
  day?: string
  timeZone?: string
  mode?: 'upcoming' | 'results'
}) {
  const settled = mode === 'results'
  const section = settled ? 'results' : 'matchday'
  const days = useMemo(
    () => daysOf(settled ? data.matches.filter((m) => m.result) : data.matches, timeZone),
    [data, timeZone, settled],
  )
  const [league, setLeague] = useState<string | null>(null)
  const day =
    days.find((d) => d.date === routeDay) ?? (settled ? days.at(-1) : (openingDay(days, now, timeZone) ?? days[0]))

  if (!day) {
    return (
      <div className="md">
        {settled ? (
          <ResultsHead data={data} views={views} timeZone={timeZone} />
        ) : (
          <header className="md-head">
            <h1>Matchday</h1>
          </header>
        )}
        <p className="md-empty">{settled ? 'No results yet. They arrive after the final whistle.' : 'No matches in the next four days.'}</p>
      </div>
    )
  }

  const leagues = leaguesOf(day.matches)
  const shown = league ? day.matches.filter((m) => m.league === league) : day.matches
  const groups = kickoffGroups(shown)
  const slot = settled ? null : nowSlot(groups, day, now, timeZone)
  const today = dateOf(now, timeZone)
  const callsOn = (matches: typeof day.matches) => matches.filter((m) => views.get(m.id)?.answer.call).length

  // Before kickoff the pen corrects at most PEN_BUDGET figures, top to bottom. After, it rings one mark: the
  // best-priced call of the day that landed.
  let ringFor: string | undefined
  if (settled) {
    let best: Bet | null = null
    for (const m of shown) {
      const call = views.get(m.id)?.answer.call ?? null
      if (call && outcomeOf(call, m) === 'landed' && (!best || call.odds > best.odds)) {
        best = call
        ringFor = m.id
      }
    }
  }
  let pens = 0
  const penFor = (view: MatchView) => {
    if (settled) return view.match.id === ringFor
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
      {settled ? (
        <ResultsHead data={data} views={views} timeZone={timeZone} />
      ) : (
        <header className="md-head">
          <h1>Matchday</h1>
          <p className="md-asof">
            lines as of <b className="num">{clockOf(Date.parse(data.lines_as_of), timeZone)}</b>
          </p>
        </header>
      )}

      <div className="md-days" role="tablist" aria-label={settled ? 'Result days' : 'Match days'}>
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
                window.location.replace(hrefOf(section, d.date))
                setLeague(null)
              }}
            >
              <span className="md-day-name">
                {!settled && d.date === today ? <i className="md-today" aria-label="Today" /> : null}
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
            return view ? <Row key={m.id} view={view} penOk={penFor(view)} settled={settled} /> : null
          }),
        ])}
        {slot === groups.length ? nowLine : null}
        {settled && shown.length ? (
          <li className="md-now md-now-final md-grid" key="final">
            <span className="md-now-label">
              Final · all <span className="num">{shown.length}</span> played
            </span>
            <span className="md-now-rule" aria-hidden="true" />
            <span className="need-line md-line-only" aria-hidden="true" />
          </li>
        ) : null}
      </ol>
    </div>
  )
}

/** The results' head: every settled call so far, what happened against what we said, and what came back. */
function ResultsHead({ data, views, timeZone }: { data: MatchdayData; views: Map<string, MatchView>; timeZone?: string }) {
  const played = data.matches.filter((m) => m.result)
  const calls = played.flatMap((m) => {
    const call = views.get(m.id)?.answer.call
    return call ? [{ call, match: m }] : []
  })
  const happened = calls.filter(({ call, match }) => outcomeOf(call, match) === 'landed')
  const said = calls.reduce((sum, { call }) => sum + call.ours, 0)
  const back = happened.reduce((sum, { call }) => sum + call.odds, 0)
  const days = daysOf(played, timeZone)
  const range = (() => {
    if (!days.length) return ''
    const label = (d: (typeof days)[number]) =>
      new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(
        Date.parse(`${d.date}T12:00:00Z`),
      )
    const first = label(days[0])
    const last = label(days[days.length - 1])
    return first === last ? first : `${first.replace(/ \w+$/, '')} – ${last}`
  })()

  return (
    <header className="md-head md-head-results">
      <h1>Results</h1>
      {played.length ? (
        <p className="md-asof">
          {range} · all <b className="num">{played.length}</b> played
        </p>
      ) : null}
      {calls.length ? (
        <div className="md-stats">
          <div>
            <b className="num">
              {happened.length}
              <small> / {calls.length}</small>
            </b>
            <span>happened</span>
          </div>
          <div>
            <b className="num">{said.toFixed(1)}</b>
            <span>we said</span>
          </div>
          <div>
            <b className="num">{back.toFixed(2)}</b>
            <span>
              back from <span className="num">{calls.length}</span>
            </span>
          </div>
        </div>
      ) : null}
    </header>
  )
}
