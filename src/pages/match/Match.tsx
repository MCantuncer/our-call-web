import { CaretDown, CaretLeft, SealCheck } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { BetGlyph } from '../../components/BetGlyph'
import { BetName } from '../../components/BetName'
import { CallLine } from '../../components/CallLine'
import { Crest } from '../../components/Crest'
import { KindGlyph } from '../../components/KindGlyph'
import { Lantern } from '../../components/Lantern'
import { UsualLine } from '../../components/UsualLine'
import { betWords } from '../../lib/betWords'
import { BET_GROUPS, backs, isSolid, landed, lineAt, regionOf, sideOfCode, walkOf, type Bet, type BetGroup, type MatchCall } from '../../lib/bets'
import type { Club } from '../../lib/football'
import { clockOf, dateOf, kickoffOf } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { recordPlaceOf } from '../../lib/record'
import { hrefOf, recordHref } from '../../lib/route'
import type { MatchView } from '../../lib/views'
import { storyOf } from '../../lib/why'
import '../../components/marks.css'
import { AfterFullTime, FullTimeState, OutMark, type CallState } from './FullTime'
import { Lately } from './Lately'
import { Standings } from './Standings'
import './Match.css'
import { WhyWeSayIt } from './WhyWeSayIt'
import { GoalWatch } from './GoalWatch'
import { RedCard } from '../../components/GoalAlert'
import { inPlay, liveClockOf, useMatchWatch } from '../../lib/goalwatch/live'
import { LEAGUE } from '../../lib/goalwatch/model'

const pct = (x: number) => Math.round(x * 100)

/** The record page on this bet, its band lit. */
function recordLinkOf(bet: Bet, matchId: string): string {
  const place = recordPlaceOf(bet.kind)
  if (!place) return hrefOf('record')
  return recordHref(place.tab, place.option, bet.record?.band.replace('%', ''), matchId)
}

const GROUP_TITLES: Record<BetGroup, string> = {
  result: 'Match result',
  goals: 'Goals',
  range: 'Goal range',
  firstHalf: 'First half',
  secondHalf: 'Second half',
  htft: 'HT/FT',
  score: 'Exact score',
  btts: 'Both score',
  teamGoals: 'Team goals',
  handicap: 'Handicap',
  resultGoals: 'Result & goals',
  resultBtts: 'Result & both score',
}

/** Exact scores show the likeliest few until asked for all 25. */
const TOP_SCORES = 6

function Percent({ value }: { value: number }) {
  return (
    <>
      {pct(value)}
      <span className="mt-pc">%</span>
    </>
  )
}

function Group({ group, bets, view, open, onToggle }: { group: BetGroup; bets: Bet[]; view: MatchView; open: boolean; onToggle: () => void }) {
  const [allScores, setAllScores] = useState(false)
  const { match } = view
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  // a frozen match keeps the call it showed at kickoff, even one an older rule picked
  const solid = (b: Bet) => isSolid(b) || b.key === view.answer.call?.key
  const best = bets.filter(solid).sort((a, b) => b.ours - a.ours)[0]
  const nearest = [...bets].filter((b) => b.times !== null).sort((a, b) => lineAt(b) - lineAt(a))[0]
  const rows = group === 'score' && !allScores ? [...bets].sort((a, b) => b.ours - a.ours).slice(0, TOP_SCORES) : bets
  const id = `mt-group-${group}`

  return (
    <div className="mt-group">
      <button type="button" className="mt-group-head mt-grid" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span className="mt-group-title">
          {GROUP_TITLES[group]}
          <CaretDown size={12} weight="bold" aria-hidden="true" />
        </span>
        {best ? <UsualLine at={lineAt(best)} isCall /> : <UsualLine at={nearest ? lineAt(nearest) : -2.2} isCall={false} />}
        <span className="mt-group-answer">
          {best ? (
            <>
              <span className="mt-bet-small">
                <BetGlyph kind={best.kind} grid={grid} size={18} />
                <span>
                  <BetName kind={best.kind} match={match} short />
                </span>
              </span>
              <span className="mt-fig mt-fig-small">
                <span className="mt-odds num">{best.odds.toFixed(2)}</span>
                <span className="mt-ours num">
                  <Percent value={best.ours} />
                </span>
              </span>
            </>
          ) : (
            <span className="mt-nobet-small">No call</span>
          )}
        </span>
      </button>
      {open ? (
        <ul className="mt-bets" id={id}>
          {rows.map((b) => (
            <li key={b.key} className={solid(b) ? 'mt-bet mt-grid mt-bet-call' : 'mt-bet mt-grid'}>
              <BetGlyph kind={b.kind} grid={grid} size={26} />
              <span className="mt-bet-name">
                <span className="mt-bet-words">
                  <BetName kind={b.kind} match={match} short />
                </span>
                {b.usual !== null ? (
                  <small>
                    usual <span className="num">{pct(b.usual)}%</span>
                  </small>
                ) : null}
              </span>
              <UsualLine at={lineAt(b)} isCall={solid(b)} />
              <span className="mt-fig mt-fig-row">
                <span className="mt-odds num">{b.odds.toFixed(2)}</span>
                <span className="mt-ours num">
                  <Percent value={b.ours} />
                </span>
              </span>
            </li>
          ))}
          {group === 'score' && bets.length > TOP_SCORES ? (
            <li>
              <button type="button" className="mt-more" onClick={() => setAllScores(!allScores)} aria-expanded={allScores}>
                {allScores ? `Top ${TOP_SCORES} scores` : `All ${bets.length} scores`}
                <CaretDown size={12} weight="bold" aria-hidden="true" />
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

/** One kind's column on the call card: the bet, ours big, the price and the league's usual rate. */
/** Did the card's call land? The Solid when there is one, else the Why not. Undefined before a result or with no call. */
function stateOf(bet: Bet | null, match: MatchView['match']): CallState | undefined {
  return bet && match.result ? (landed(bet.kind, match.result) ? 'landed' : 'missed') : undefined
}

function Kind({ kind, bet, short, view, source }: { kind: 'solid' | 'why'; bet: Bet | null; short: boolean; view: MatchView; source: string }) {
  const { codes } = useNotation()
  const { match } = view
  const out = short ? undefined : stateOf(bet, match)
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  const name = kind === 'why' ? 'Why not' : 'Solid'
  const head = (
    <p className="mt-kind-name">
      <KindGlyph kind={kind} />
      {name}
      <OutMark state={out} />
    </p>
  )
  if (!bet || short) {
    return (
      <div className="mt-kind mt-kind-dead" aria-label={bet && short ? `${name}: no call, price too short. ${betWords(bet.kind, match, codes)}, ours ${pct(bet.ours)}%${bet.iddaa !== null ? `, ${source} ${pct(bet.iddaa)}%` : ''}` : `${name}: no call`}>
        {head}
        {bet ? (
          <p className="mt-kind-bet">
            <BetGlyph kind={bet.kind} grid={grid} size={22} />
            <span>
              <BetName kind={bet.kind} match={match} short />
            </span>
          </p>
        ) : null}
        <p className="mt-nocall">
          No call{short ? <small>price too short</small> : null}
        </p>
        {bet && short ? (
          <>
            <p className="mt-kind-row">
              <b className="num">
                <Percent value={bet.ours} />
              </b>{' '}
              ours
            </p>
            {bet.iddaa !== null ? (
              <p className="mt-kind-row">
                <b className="num">
                  <Percent value={bet.iddaa} />
                </b>{' '}
                {source} <span className="num">{bet.odds.toFixed(2)}</span>
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    )
  }
  return (
    <div
      className={`mt-kind mt-kind-${kind}`}
      aria-label={`${name}: ${betWords(bet.kind, match, codes)}, ours ${pct(bet.ours)}%, ${source} ${bet.odds.toFixed(2)}${bet.usual !== null ? `, usually ${pct(bet.usual)}%` : ''}${out ? `, ${out === 'landed' ? 'happened' : 'did not happen'}` : ''}`}
    >
      {head}
      <p className="mt-kind-bet">
        <BetGlyph kind={bet.kind} grid={grid} size={22} />
        <span>
          <BetName kind={bet.kind} match={match} short />
        </span>
      </p>
      <p className="mt-kind-hero num">
        <Percent value={bet.ours} />
      </p>
      <p className="mt-kind-row">
        <b className="num">{bet.odds.toFixed(2)}</b> {source}
      </p>
      {bet.usual !== null ? (
        <p className="mt-kind-row">
          usual <span className="num">{pct(bet.usual)}%</span>
        </p>
      ) : null}
    </div>
  )
}

/** A Solid and the "why not" that backs it, side by side over one ruler of times-usual, then each kind's record. */
function Pair({ answer, view, source, after }: { answer: MatchCall; view: MatchView; source: string; after?: ReactNode }) {
  const why = answer.whyNot as Bet
  const call = answer.call
  const solid = call ?? (answer.short ? answer.nearest : null)
  const ground = solid ? lineAt(solid) : 3
  const story = storyOf(view.match, answer)
  return (
    <>
      <div className="mt-pair">
        <Kind kind="solid" bet={solid} short={!call && answer.short} view={view} source={source} />
        <Kind kind="why" bet={why} short={false} view={view} source={source} />
      </div>
      {after}
      {story ? (
        <WhyWeSayIt story={story} answer={answer} match={view.match} />
      ) : (
        <div className="mt-ruler-wrap" aria-hidden="true">
          <span className="mt-tick mt-tick-usual">usual</span>
          <span className="mt-tick mt-tick-bold num">×1.3</span>
          <span className="mt-tick mt-tick-x2 num">×2</span>
          <UsualLine at={ground} isCall={Boolean(call)} mark={Boolean(solid)} air={{ at: lineAt(why), from: ground }} />
        </div>
      )}
      <ul className="mt-records">
        {call?.bold ? (
          <li aria-label={`Solid calls this bold: said ${call.bold.said.toFixed(1)}%, happened ${call.bold.happened.toFixed(1)}% in ${call.bold.matches.toLocaleString('en-US')} matches`}>
            <KindGlyph kind="solid" />
            <span>
              said <b className="num">{call.bold.said.toFixed(1)}%</b>, happened <b className="num">{call.bold.happened.toFixed(1)}%</b> ·{' '}
              <span className="num">{call.bold.matches.toLocaleString('en-US')}</span> this bold
            </span>
          </li>
        ) : null}
        {why.whyNot ? (
          <li aria-label={`Why not calls like this: said ${why.whyNot.said.toFixed(1)}%, happened ${why.whyNot.happened.toFixed(1)}% in ${why.whyNot.matches.toLocaleString('en-US')} matches`}>
            <KindGlyph kind="why" />
            <span>
              said <b className="num">{why.whyNot.said.toFixed(1)}%</b>, happened <b className="num">{why.whyNot.happened.toFixed(1)}%</b> ·{' '}
              <span className="num">{why.whyNot.matches.toLocaleString('en-US')}</span> like this
            </span>
          </li>
        ) : null}
      </ul>
    </>
  )
}

/** Ours as shown: whole points, with a tenth under 10% (a plot twist's 4.6%). */
const tenth = (x: number) => (x < 0.095 ? (x * 100).toFixed(1) : String(pct(x)))

/**
 * The plot twist, the call's second act: the walk drawn big beside what has to happen (one side leads at half time,
 * the other wins), ours as the hero, its own track on a ruler of times-usual, then its record blind and older.
 */
function Twist({ bet, view, source }: { bet: Bet; view: MatchView; source: string }) {
  const { match } = view
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  if (bet.kind.group !== 'htft') return null
  const [first, full] = bet.kind.htft.split('/').map(sideOfCode)
  const club = (side: number): Club => (side === 0 ? match.home : match.away)
  const out = match.result ? (landed(bet.kind, match.result) ? 'landed' : 'missed') : undefined
  const walk = walkOf(bet.kind, match.result)
  const rec = view.plotTwists
  const said = `Plot twist: half time, full time ${bet.kind.htft}: ${club(first).short} lead at half time, ${club(full).short} win, ours ${tenth(bet.ours)}%${bet.usual !== null ? `, usually ${tenth(bet.usual)}%` : ''}, ${source} ${bet.odds.toFixed(2)}${out ? `, ${out === 'landed' ? 'happened' : 'did not happen'}` : ''}`
  return (
    <div className={`mt-tw${out ? ` mt-tw-${out}` : ''}`}>
      <div className="mt-tw-head">
        <p className="mt-kind-name">
          <KindGlyph kind="twist" />
          Plot twist
        </p>
        <p className="mt-tw-code">
          HT/FT <b className="num">{bet.kind.htft}</b>
        </p>
      </div>
      <div className="mt-tw-acts" aria-label={said}>
        <span className="mt-tw-walk">
          <BetGlyph kind={bet.kind} grid={grid} size={72} walk={walk} />
        </span>
        <ul className="mt-tw-list" aria-hidden="true">
          <li className="mt-tw-act mt-tw-ht">
            <span className="mt-tw-when">HT</span>
            <Crest club={club(first)} size={20} />
            <span>
              <b>{club(first).short}</b> lead
            </span>
          </li>
          <li className="mt-tw-act mt-tw-ft">
            <span className="mt-tw-when">FT</span>
            <Crest club={club(full)} lit size={20} />
            <span>
              <b>{club(full).short}</b> win
            </span>
          </li>
        </ul>
      </div>
      <div className="mt-tw-figs" aria-hidden="true">
        <p>
          <b className="mt-tw-hero num">
            {tenth(bet.ours)}
            <span className="mt-pc">%</span>
          </b>
          <span>ours</span>
        </p>
        {bet.usual !== null ? (
          <p>
            <b className="num">
              {tenth(bet.usual)}
              <span className="mt-pc">%</span>
            </b>
            <span>usual</span>
          </p>
        ) : null}
        <p>
          <b className="num">{bet.odds.toFixed(2)}</b>
          <span>{source}</span>
        </p>
      </div>
      <div className="mt-ruler-wrap mt-tw-ruler" aria-hidden="true">
        <span className="mt-tick mt-tick-usual">usual</span>
        <span className="mt-tick mt-tick-bold num">×1.3</span>
        <span className="mt-tick mt-tick-x2 num">×2</span>
        <UsualLine at={0} isCall={false} mark={false} twist={{ at: lineAt(bet), outcome: out }} />
      </div>
      {rec ? (
        <ul className="mt-records">
          <li
            aria-label={`Plot twists like this, ${rec.seasons}: said ${rec.blind.said.toFixed(1)}%, happened ${rec.blind.happened.toFixed(1)}% in ${rec.blind.matches} matches; ${rec.older_seasons}: said ${rec.older.said.toFixed(1)}%, happened ${rec.older.happened.toFixed(1)}% in ${rec.older.matches}`}
          >
            <KindGlyph kind="twist" />
            <span>
              said <b className="num">{rec.blind.said.toFixed(1)}%</b>, happened <b className="num">{rec.blind.happened.toFixed(1)}%</b> ·{' '}
              <span className="num">{rec.blind.matches}</span> like this
              <small className="mt-tw-older" aria-hidden="true">
                <span className="num">{rec.older_seasons.replace(/(\d{4})–\d{2} to (\d{4})–(\d{2})/, (_, a, _b, c) => `${a}–${c}`)}</span> said{' '}
                <span className="num">{rec.older.said.toFixed(1)}%</span>, happened <span className="num">{rec.older.happened.toFixed(1)}%</span> ·{' '}
                <span className="num">{rec.older.matches}</span>
              </small>
            </span>
          </li>
        </ul>
      ) : null}
    </div>
  )
}

/** One match: its lantern, our call drawn against the league's usual rate, its record, and every bet folded by group. */
export function Match({
  view,
  linesAsOf,
  source,
  timeZone,
  now,
}: {
  view: MatchView
  linesAsOf: string
  source: string
  timeZone?: string
  /** The page's clock, for how fresh the goal watch is. */
  now?: number
}) {
  const { codes } = useNotation()
  const { match, bets, answer } = view
  // Goal watch: once the feed has seen the match. In play, the hero carries the minute and the score.
  const watch = useMatchWatch(match.id)
  const at = now ?? (watch ? Date.parse(watch.seen) : 0)
  const playing = watch && !match.result && inPlay(watch, at) ? watch : undefined
  // The goal watch card only where the watch passed for the league; other matches keep the live score in the hero.
  const watched = watch && LEAGUE[match.league] ? watch : undefined
  const [open, setOpen] = useState<Set<BetGroup>>(() => new Set<BetGroup>(['result']))
  const call = answer.call
  const shown = call ?? answer.nearest
  const story = answer.whyNot ? null : storyOf(match, answer)
  const lit = call ? backs(call.kind) : answer.whyNot ? backs(answer.whyNot.kind) : null
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  const kickoff = kickoffOf(match)
  const dayLabel = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(kickoff)
  const ft = match.ours.ft
  const odds = match.odds.ft
  // The card stands for the Solid when there is one, else the Why not; the loss line is for the first lost of the two.
  const lead = call ?? answer.whyNot
  const state = stateOf(lead, match)
  const lost = [call, answer.whyNot].find((b) => stateOf(b, match) === 'missed') ?? null
  const after = <AfterFullTime lost={lost} told={lost ?? lead ?? answer.plotTwist} match={match} />
  const toggle = (g: BetGroup) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(g)) next.delete(g)
      else next.add(g)
      return next
    })

  return (
    <article className={watched ? 'mt mt-gw-on' : 'mt'}>
      <a className="mt-back" href={hrefOf('matchday', dateOf(kickoff, timeZone))}>
        <CaretLeft size={18} aria-hidden="true" />
        Matchday
      </a>

      <section className="mt-hero">
        <h1 className="sr-only">
          {match.home.name} v {match.away.name}
        </h1>
        <p className="mt-meta">
          {playing ? (
            <>
              <span className={`mt-live mt-live-${playing.phase}`}>
                {playing.phase !== 'HT' ? <i className="mt-live-dot" aria-hidden="true" /> : null}
                <b className="num">{liveClockOf(playing)}</b>
                <RedCard n={playing.reds} />
              </span>
              {' · '}
            </>
          ) : null}
          <b className="num">{clockOf(kickoff, timeZone)}</b> · {dayLabel} · {match.league}
          {match.country ? `, ${match.country}` : null}
          {match.result ? (
            <>
              {' · '}FT{' '}
              <b className="num">
                {match.result.ft[0]}–{match.result.ft[1]}
              </b>
            </>
          ) : null}
        </p>
        <Lantern grid={grid} region={shown ? regionOf(shown.kind) : null} isCall={Boolean(call)} ft={match.result?.ft} />
        <div className="mt-corner mt-corner-home">
          <Crest club={match.home} lit={lit === 'home'} size={44} />
          <p className="mt-team">
            {match.home.short}
            {playing ? <b className="mt-live-score num">{playing.score[0]}</b> : null}
          </p>
          <small>
            <span className="num">{match.goals_expected[0].toFixed(2)}</span> xG
          </small>
        </div>
        <div className="mt-corner mt-corner-away">
          <Crest club={match.away} lit={lit === 'away'} size={44} />
          <p className="mt-team">
            {playing ? <b className="mt-live-score num">{playing.score[1]}</b> : null}
            {match.away.short}
          </p>
          <small>
            <span className="num">{match.goals_expected[1].toFixed(2)}</span> xG
          </small>
        </div>
        {([0, 1, 2] as const).map((side) => (
          <p key={side} className={`mt-side mt-side-${side}`}>
            {/* The visitor's code sits on the outer edge, mirroring the home side. */}
            {side !== 2 ? <b className="num">{codes[side]}</b> : null}
            <span className="num">{odds[side].toFixed(2)}</span>
            <span className="mt-side-ours num">
              <Percent value={ft[side]} />
            </span>
            {side === 2 ? <b className="num">{codes[side]}</b> : null}
          </p>
        ))}
      </section>

      {watched ? <GoalWatch watch={watched} now={at} names={[match.home.short, match.away.short]} /> : null}

      <section className={`mt-call${state ? ` mt-call-${state}` : ''}`} aria-labelledby="mt-call-title">
        <div className="mt-call-who">
          <h2 id="mt-call-title">Our call</h2>
          {match.result ? (
            <FullTimeState state={state} />
          ) : (
            <span>
              as of <span className="num">{clockOf(Date.parse(match.lines_as_of ?? linesAsOf), timeZone)}</span>
            </span>
          )}
        </div>
        {answer.whyNot ? (
          <Pair answer={answer} view={view} source={source} after={after} />
        ) : (
          <>
            {call ? (
              <p className="mt-call-bet">
                <BetGlyph kind={call.kind} grid={grid} size={28} />
                <span>
                  <BetName kind={call.kind} match={match} />
                </span>
              </p>
            ) : (
              <>
                <p className="mt-call-bet">
                  No call{answer.short ? <small> · price too short</small> : null}
                </p>
                {shown ? (
                  <p className="mt-call-near">
                    <BetGlyph kind={shown.kind} grid={grid} size={24} />
                    <span>
                      <BetName kind={shown.kind} match={match} />
                    </span>
                  </p>
                ) : null}
              </>
            )}
            {shown ? (
              <div className="mt-call-fig">
                <div>
                  <b className="num">
                    <Percent value={shown.ours} />
                  </b>
                  <span>ours</span>
                </div>
                {shown.usual !== null ? (
                  <div className="mt-fig-quiet">
                    <b className="num">
                      <Percent value={shown.usual} />
                    </b>
                    <span>usual in the {match.league}</span>
                  </div>
                ) : null}
                <div className="mt-fig-quiet">
                  <b className="num">{shown.odds.toFixed(2)}</b>
                  {answer.short && shown.iddaa !== null ? (
                    <span aria-label={`${source} without its cut: ${Math.round(shown.iddaa * 100)}%`}>
                      {source} <span className="num">{Math.round(shown.iddaa * 100)}%</span>
                    </span>
                  ) : (
                    <span>{source}</span>
                  )}
                </div>
              </div>
            ) : null}
            {after}
            {story ? <WhyWeSayIt story={story} answer={answer} match={match} /> : shown ? <CallLine bet={shown} /> : null}
            {call?.bold ? (
              <p
                className="mt-record"
                aria-label={`Bets we believed this boldly: said ${call.bold.said.toFixed(1)}%, happened ${call.bold.happened.toFixed(1)}% in ${call.bold.matches.toLocaleString('en-US')} matches`}
              >
                <SealCheck size={18} aria-hidden="true" />
                <span>
                  said <b className="num">{call.bold.said.toFixed(1)}%</b>, happened{' '}
                  <b className="num">{call.bold.happened.toFixed(1)}%</b> ·{' '}
                  <span className="num">{call.bold.matches.toLocaleString('en-US')}</span> beliefs this bold
                </span>
              </p>
            ) : shown?.record ? (
              <a
                className="mt-record"
                href={recordLinkOf(shown, match.id)}
                aria-label={`${betWords(shown.kind, match, codes)}: said ${shown.record.said.toFixed(1)}%, happened ${shown.record.happened.toFixed(1)}% in ${shown.record.matches.toLocaleString('en-US')} matches like this`}
              >
                <SealCheck size={18} aria-hidden="true" />
                <span>
                  said <b className="num">{shown.record.said.toFixed(1)}%</b>, happened{' '}
                  <b className="num">{shown.record.happened.toFixed(1)}%</b> ·{' '}
                  <span className="num">{shown.record.matches.toLocaleString('en-US')}</span> like this
                </span>
              </a>
            ) : (
              <p className="mt-record">
                <SealCheck size={18} aria-hidden="true" />
                <span>No record for this line yet</span>
              </p>
            )}
          </>
        )}
        {answer.plotTwist ? <Twist bet={answer.plotTwist} view={view} source={source} /> : null}
      </section>

      {match.form ? <Lately match={match} /> : null}
      {view.table ? <Standings match={match} table={view.table} /> : null}

      <section className="mt-every" aria-labelledby="mt-every-title">
        <h2 id="mt-every-title">Every bet</h2>
        <div className="mt-colhead mt-grid" aria-hidden="true">
          <span className="usual-line" />
          <span className="mt-src">
            <b>{source}</b> · ours
          </span>
        </div>
        {BET_GROUPS.map((g) => {
          const inGroup = bets.filter((b) => b.kind.group === g)
          // Older lines carry no side bets: no empty group for them.
          return inGroup.length ? (
            <Group key={g} group={g} bets={inGroup} view={view} open={open.has(g)} onToggle={() => toggle(g)} />
          ) : null
        })}
      </section>
    </article>
  )
}
