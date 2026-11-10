import { useMemo, useState } from 'react'
import { BetGlyph } from '../../components/BetGlyph'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { KindGlyph } from '../../components/KindGlyph'
import { UsualLine } from '../../components/UsualLine'
import { PenRing } from '../../components/Pen'
import { betWords } from '../../lib/betWords'
import { backs, landed, lineAt, type Bet } from '../../lib/bets'
import type { Match, MatchdayData } from '../../lib/football'
import { clockOf, dateOf, daysOf, kickoffGroups, leaguesOf, nowSlot, openingDay } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { hrefOf, matchHref } from '../../lib/route'
import type { MatchCall } from '../../lib/bets'
import type { MatchView } from '../../lib/views'
import '../../components/marks.css'
import './Matchday.css'

const pct = (x: number) => Math.round(x * 100)

/** Which kinds of call to show: none picked shows every match. */
export interface Kinds {
  solid: boolean
  why: boolean
}

const KINDS_KEY = 'oc-kinds'
const OLD_CALLS_ONLY_KEY = 'oc-calls-only'

/** The kinds are remembered per browser; storage can be missing or blocked, so it falls back to every match. */
function readKinds(): Kinds {
  try {
    const saved = window.localStorage.getItem(KINDS_KEY)
    if (saved) return { solid: saved !== 'why', why: saved !== 'solid' }
    // "Calls only", before "why not" calls came: the Solid plate.
    if (window.localStorage.getItem(OLD_CALLS_ONLY_KEY) === '1') return { solid: true, why: false }
  } catch {
    // fall through
  }
  return { solid: false, why: false }
}

function saveKinds(k: Kinds) {
  try {
    window.localStorage.removeItem(OLD_CALLS_ONLY_KEY)
    if (k.solid || k.why) window.localStorage.setItem(KINDS_KEY, k.solid && k.why ? 'both' : k.solid ? 'solid' : 'why')
    else window.localStorage.removeItem(KINDS_KEY)
  } catch {
    // Not remembered; the filter still works for this visit.
  }
}

/** A match passes the plates when it has a call of a picked kind; with none picked, every match does. */
const passes = (answer: MatchCall | undefined, k: Kinds) =>
  (!k.solid && !k.why) || Boolean(answer && ((k.solid && answer.call) || (k.why && answer.whyNot)))

/** Did the call land? Null until the match has a result. */
const outcomeOf = (call: Bet | null, match: Match) =>
  call && match.result ? (landed(call.kind, match.result) ? 'landed' : 'missed') : undefined

function Row({ view, penOk, settled, kinds }: { view: MatchView; penOk: boolean; settled: boolean; kinds: Kinds }) {
  const { codes } = useNotation()
  const { match, answer } = view
  const call = answer.call
  const near = answer.nearest
  // With one plate on, the other kind steps back: hidden, its place kept by a small dot.
  const showSolid = !(kinds.why && !kinds.solid)
  const whyNot = kinds.solid && !kinds.why ? null : answer.whyNot
  const lit = call ? backs(call.kind) : whyNot ? backs(whyNot.kind) : null
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  // A played match shows its score and whether the call landed on the Matchday too, not only on Results.
  const over = settled || Boolean(match.result)
  const score = over ? match.result?.ft : undefined
  const half = over ? match.result?.ht : undefined
  const outcome = over ? outcomeOf(call, match) : undefined
  const whyOutcome = over ? outcomeOf(whyNot, match) : undefined
  const winner = score ? (score[0] > score[1] ? 0 : score[0] < score[1] ? 1 : -1) : -1

  const said = (bet: Bet, kind: string, out?: 'landed' | 'missed') =>
    `${kind}: ${betWords(bet.kind, match, codes)}, ours ${pct(bet.ours)}%${bet.usual !== null ? `, usually ${pct(bet.usual)}%` : ''}, ${bet.odds.toFixed(2)}${out ? `, ${out === 'landed' ? 'happened' : 'did not happen'}` : ''}`

  const callCell = (bet: Bet, kind: 'solid' | 'why', out?: 'landed' | 'missed') => (
    <span
      className={kind === 'why' ? 'md-call md-call-air' : 'md-call md-call-solid'}
      aria-label={kind === 'why' ? said(bet, call ? 'Why not, the sharper version' : 'Why not', out) : said(bet, 'Solid', out)}
    >
      <span className="md-bet">
        <BetGlyph kind={bet.kind} grid={grid} size={24} />
        <span>
          <BetName kind={bet.kind} match={match} />
        </span>
      </span>
      <span className="md-fig">
        <span className="md-kind">{kind === 'why' ? 'Why not' : 'Solid'}</span>
        <span className="md-odds num">{bet.odds.toFixed(2)}</span>
        <span className="md-ours num">
          {pct(bet.ours)}
          <span className="md-pc">%</span>
        </span>
      </span>
    </span>
  )

  const cells = []
  if (call && showSolid) cells.push(<span key="solid">{callCell(call, 'solid', outcome)}</span>)
  else if (!call && whyNot && answer.short && showSolid)
    cells.push(
      <span key="dead" className="md-call md-call-dead" aria-label="Solid: no call, price too short">
        <span className="md-kind">Solid</span> <span className="md-short">price too short</span>
      </span>,
    )
  if (whyNot) cells.push(<span key="why">{callCell(whyNot, 'why', whyOutcome)}</span>)
  const answerCell = cells.length ? (
    cells
  ) : (
    <span className="md-nobet">
      No call
      {answer.short ? <small>price too short</small> : null}
    </span>
  )

  // The "why not" is played from the Solid's place, or from the price-too-short ring, else from 1.3 times usual.
  const ground = call ? lineAt(call) : near ? lineAt(near) : -2.2
  const from = call || answer.short ? ground : 3
  const both = cells.length > 1
  const classes = ['md-row', 'md-grid']
  if (!call && !whyNot) classes.push('md-row-nobet')
  if (both) classes.push('md-row-both')

  return (
    <li className={classes.join(' ')}>
      <a
        className="md-open"
        href={matchHref(match.id)}
        aria-label={
          score
            ? `${match.home.short} ${score[0]}, ${match.away.short} ${score[1]}${half ? `, half time ${half[0]}-${half[1]}` : ''}`
            : `${match.home.short} v ${match.away.short}`
        }
      />
      <span className="md-crests">
        <Crest club={match.home} lit={lit === 'home'} />
        <Crest club={match.away} lit={lit === 'away'} />
      </span>
      <span className="md-names">
        {[match.home, match.away].map((club, i) => (
          <span key={i} className={score && winner !== -1 && winner !== i ? 'md-name md-name-lost' : 'md-name'}>
            <span className="md-name-text">{club.short}</span>
            {score ? (
              <span className="md-score num">
                {half ? <span className="md-ht">{half[i]}</span> : null}
                {score[i]}
              </span>
            ) : null}
          </span>
        ))}
      </span>
      <UsualLine
        at={ground}
        isCall={Boolean(call)}
        ghost={Boolean(call) && !showSolid}
        mark={Boolean(call || !whyNot || answer.short)}
        outcome={outcome}
        air={whyNot ? { at: lineAt(whyNot), from, outcome: whyOutcome } : undefined}
      >
        {penOk && outcome === 'landed' ? <PenRing /> : null}
      </UsualLine>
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
  const [kinds, setKinds] = useState(readKinds)
  const pickKinds = (next: Kinds) => {
    setKinds(next)
    saveKinds(next)
  }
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

  const pool = day.matches.filter((m) => passes(views.get(m.id)?.answer, kinds))
  const leagues = leaguesOf(pool)
  // A league picked before a plate may have no calls of that kind left: fall back to every league.
  const pickedLeague = league && leagues.some((l) => l.league === league) ? league : null
  const shown = pickedLeague ? pool.filter((m) => m.league === pickedLeague) : pool
  const groups = kickoffGroups(shown)
  const slot = settled ? null : nowSlot(groups, day, now, timeZone)
  const today = dateOf(now, timeZone)
  const count = (matches: typeof day.matches, kind: 'call' | 'whyNot') => matches.filter((m) => views.get(m.id)?.answer[kind]).length
  const solids = count(day.matches, 'call')
  const whyNots = count(day.matches, 'whyNot')

  // After kickoff the pen rings one mark: the best-priced call of the day that landed.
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

  const nowLine = (
    <li className="md-now md-grid" key="now">
      <span className="md-now-label">
        Now <b className="num">{clockOf(now, timeZone)}</b>
      </span>
      <span className="md-now-rule" aria-hidden="true" />
      <span className="usual-line md-line-only" aria-hidden="true" />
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
          const s = count(d.matches, 'call')
          const w = count(d.matches, 'whyNot')
          return (
            <button
              key={d.date}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={`${d.weekday} ${d.day}${!settled && d.date === today ? ', today' : ''}: ${s} Solid, ${w} Why not, in ${d.matches.length} matches`}
              className="md-day"
              onClick={() => {
                // The day lives in the address (so Back from a match returns to it) without adding a history step.
                window.location.replace(hrefOf(section, d.date))
                setLeague(null)
              }}
            >
              <span className="md-day-name">
                {!settled && d.date === today ? <i className="md-today" /> : null}
                {d.weekday} <span className="num">{d.day}</span>
              </span>
              <small aria-hidden="true">
                <span className={s ? 'md-dk' : 'md-dk md-dk-zero'}>
                  <KindGlyph kind="solid" size={12} />
                  <span className="num">{s}</span>
                </span>
                <span className={w ? 'md-dk' : 'md-dk md-dk-zero'}>
                  <KindGlyph kind="why" size={12} />
                  <span className="num">{w}</span>
                </span>
                <span>
                  in <span className="num">{d.matches.length}</span>
                </span>
              </small>
            </button>
          )
        })}
      </div>

      <div className="md-leagues" role="group" aria-label="Leagues">
        <button type="button" className="md-plate" aria-pressed={kinds.solid} onClick={() => pickKinds({ ...kinds, solid: !kinds.solid })}>
          <KindGlyph kind="solid" />
          Solid <span className="num">{solids}</span>
        </button>
        <button type="button" className="md-plate" aria-pressed={kinds.why} onClick={() => pickKinds({ ...kinds, why: !kinds.why })}>
          <KindGlyph kind="why" />
          Why not <span className="num">{whyNots}</span>
        </button>
        <span className="md-filter-rule" aria-hidden="true" />
        <button type="button" aria-pressed={pickedLeague === null} onClick={() => setLeague(null)}>
          All <span className="num">{pool.length}</span>
        </button>
        {leagues.map((l) => (
          <button
            key={l.league}
            type="button"
            aria-pressed={pickedLeague === l.league}
            title={l.country ? `${l.league}, ${l.country}` : undefined}
            onClick={() => setLeague(l.league)}
          >
            {l.league} <span className="num">{l.count}</span>
          </button>
        ))}
      </div>

      <div className="md-colhead md-grid" aria-hidden="true">
        <span />
        <span />
        <span className="usual-line md-line-only">
          <span className="md-needs">usual</span>
          <span className="md-plus3 num">×1.3</span>
          <span className="md-x2 num">×2</span>
        </span>
        <span className="md-src">
          <b>{data.odds_source}</b> · ours
        </span>
      </div>

      {shown.length ? (
        <ol className="md-list">
          {groups.flatMap((g, i) => [
            ...(slot === i ? [nowLine] : []),
            <li className="md-channel md-grid" key={`ko-${g.kickoff}`}>
              <span className="md-ko num">{clockOf(g.kickoff, timeZone)}</span>
              <span className="usual-line md-line-only" aria-hidden="true" />
            </li>,
            ...g.matches.map((m) => {
              const view = views.get(m.id)
              return view ? <Row key={m.id} view={view} penOk={settled && m.id === ringFor} settled={settled} kinds={kinds} /> : null
            }),
          ])}
          {slot === groups.length ? nowLine : null}
          {settled && shown.length ? (
            <li className="md-now md-now-final md-grid" key="final">
              <span className="md-now-label">
                Final · all <span className="num">{shown.length}</span> played
              </span>
              <span className="md-now-rule" aria-hidden="true" />
              <span className="usual-line md-line-only" aria-hidden="true" />
            </li>
          ) : null}
        </ol>
      ) : (
        <p className="md-empty">
          No calls on this day.{' '}
          <button type="button" className="md-empty-all" onClick={() => pickKinds({ solid: false, why: false })}>
            Show all <span className="num">{day.matches.length}</span> matches
          </button>
        </p>
      )}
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
      new Intl.DateTimeFormat('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone,
      }).format(Date.parse(`${d.date}T12:00:00Z`))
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
