import { ArrowRight, X } from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BetGlyph } from '../../components/BetGlyph'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { HowItWent } from '../../components/HowItWent'
import { KindGlyph, type Kind } from '../../components/KindGlyph'
import { Lantern } from '../../components/Lantern'
import { LossLine } from '../../components/LossLine'
import { UsualLine } from '../../components/UsualLine'
import { PenRing } from '../../components/Pen'
import { GoalAlert, RedCard } from '../../components/GoalAlert'
import { chanceNow, inPlay, liveClockOf, pct as livePct, stalledFor, useMatchWatch, watchWords, type MatchWatch } from '../../lib/goalwatch/live'
import { betWords, twistWords } from '../../lib/betWords'
import { backs, landed, lineAt, regionOf, walkOf, type Bet } from '../../lib/bets'
import type { Match, MatchdayData } from '../../lib/football'
import { clockOf, dateOf, daysAhead, daysOf, kickoffGroups, kickoffOf, leaguesOf, nowSlot, openingDay, resultsOpeningDay } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { lossLine, minutesOf } from '../../lib/lossLine'
import { scorecardOf } from '../../lib/scorecard'
import { hrefOf, matchHref } from '../../lib/route'
import type { MatchCall } from '../../lib/bets'
import type { MatchView } from '../../lib/views'
import '../../components/marks.css'
import './Matchday.css'
import { DayScorecard } from './DayScorecard'
import { KuponSlips, KuponStubs, type Pointing } from './Kupon'
import type { Kupon, KuponLeg } from '../../lib/kupons'

const pct = (x: number) => Math.round(x * 100)
/** Ours as shown: whole points, with a tenth under 10% (a plot twist's 4.6%). */
const ourPct = (x: number) => (x < 0.095 ? (x * 100).toFixed(1) : String(pct(x)))

/** A Kupon leg as the board shows it: its bet, and every target whose slip holds it. */
interface BoardLeg {
  leg: KuponLeg
  targets: number[]
}

/** The day's Kupon legs by match: one entry per bet, so a leg on both slips carries both figures. */
function legsByMatch(kupons: readonly Kupon[]): Map<string, BoardLeg[]> {
  const by = new Map<string, BoardLeg[]>()
  for (const k of [...kupons].sort((a, b) => a.target - b.target))
    for (const leg of k.legs) {
      const list = by.get(leg.match) ?? []
      const same = list.find((x) => x.leg.key === leg.key)
      if (same) same.targets.push(k.target)
      else list.push({ leg, targets: [k.target] })
      by.set(leg.match, list)
    }
  return by
}

/** The 5+ / 12+ after a bet a Kupon holds, in ink. */
function Figs({ targets }: { targets: readonly number[] }) {
  return (
    <>
      {targets.map((t) => (
        <span key={t} className="kp-fig num" aria-hidden="true">
          {t}+
        </span>
      ))}
    </>
  )
}

const inKupon = (targets: readonly number[] | undefined) => (targets?.length ? `, in Kupon ${targets.map((t) => `${t}+`).join(' and ')}` : '')

/** Which kinds of call to show: none picked shows every match. */
export interface Kinds {
  solid: boolean
  why: boolean
  twist: boolean
}

const NO_KINDS: Kinds = { solid: false, why: false, twist: false }
const anyKind = (k: Kinds) => k.solid || k.why || k.twist

const KINDS_KEY = 'oc-kinds'
const OLD_CALLS_ONLY_KEY = 'oc-calls-only'

/** The kinds are remembered per browser; storage can be missing or blocked, so it falls back to every match. */
function readKinds(): Kinds {
  try {
    const saved = window.localStorage.getItem(KINDS_KEY)
    // Before plot twists the plates were saved as 'both', 'solid' or 'why'; now as the picked kinds, comma separated.
    if (saved === 'both') return { solid: true, why: true, twist: false }
    if (saved) {
      const on = new Set(saved.split(','))
      return { solid: on.has('solid'), why: on.has('why'), twist: on.has('twist') }
    }
    // "Calls only", before "why not" calls came: the Solid plate.
    if (window.localStorage.getItem(OLD_CALLS_ONLY_KEY) === '1') return { ...NO_KINDS, solid: true }
  } catch {
    // fall through
  }
  return NO_KINDS
}

function saveKinds(k: Kinds) {
  try {
    window.localStorage.removeItem(OLD_CALLS_ONLY_KEY)
    const on = (['solid', 'why', 'twist'] as const).filter((kind) => k[kind])
    if (on.length) window.localStorage.setItem(KINDS_KEY, on.join(','))
    else window.localStorage.removeItem(KINDS_KEY)
  } catch {
    // Not remembered; the filter still works for this visit.
  }
}

/** A match passes the plates when it has a call of a picked kind; with none picked, every match does. */
const passes = (answer: MatchCall | undefined, k: Kinds) =>
  !anyKind(k) || Boolean(answer && ((k.solid && answer.call) || (k.why && answer.whyNot) || (k.twist && answer.plotTwist)))

const KIND_NAME: Record<Kind, string> = { solid: 'Solid', why: 'Why not', twist: 'Plot twist' }

/** Did the call land? Null until the match has a result. */
const outcomeOf = (call: Bet | null, match: Match) =>
  call && match.result ? (landed(call.kind, match.result) ? 'landed' : 'missed') : undefined

/** Wide screens show the pointed match beside the board. */
const WIDE = '(min-width: 1280px)'
/** The mouse waits this long before the pane follows it, so a pass across the board doesn't flicker it. */
const POINT_WAIT = 90
/** Where the row you opened is kept, so Back lands on it again. */
const PICK_KEY = 'mdPick'

/** Where the Results rows you opened are kept, so Back from a match finds them open. */
const OPEN_KEY = 'mdOpen'

const openOnBack = (): string[] => {
  try {
    const s = window.history.state as Record<string, unknown> | null
    const ids = s?.[OPEN_KEY]
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

const pickedOnBack = (): string | null => {
  try {
    const s = window.history.state as Record<string, unknown> | null
    return typeof s?.[PICK_KEY] === 'string' ? (s[PICK_KEY] as string) : null
  } catch {
    return null
  }
}

/**
 * The two clubs, always in the same place: home over away on wide screens, one line on phones. A row without a
 * Solid says why after them (on wide screens, in the Solid's own column).
 */
function Teams({
  match,
  score,
  half,
  winner,
  lit,
  tail,
}: {
  match: Match
  score?: readonly number[]
  /** The first half's score, small beside (wide) or under (phone) the final one. */
  half?: readonly number[]
  winner: number
  lit: 'home' | 'away' | null
  tail?: ReactNode
}) {
  return (
    <span className="md-teams">
      <span className="md-pair">
      {[match.home, match.away].map((club, i) => (
        <span key={i} className={score && winner !== -1 && winner !== i ? 'md-team md-team-lost' : 'md-team'}>
          {i === 1 ? (
            <span className="md-vs" aria-hidden="true">
              {score ? (
                <span className="md-vs-score">
                  <span className="num">
                    {score[0]}–{score[1]}
                  </span>
                  {half ? (
                    <small className="md-vs-ht num">
                      {half[0]}–{half[1]}
                    </small>
                  ) : null}
                </span>
              ) : (
                '–'
              )}
            </span>
          ) : null}
          <Crest club={club} lit={lit === (i === 0 ? 'home' : 'away')} size={20} />
          <span className="md-team-name">{club.short}</span>
          {score ? (
            <b className="md-team-score num" aria-hidden="true">
              {score[i]}
            </b>
          ) : null}
        </span>
      ))}
      {half ? (
        <small className="md-pair-ht num" aria-hidden="true">
          {half[0]}–{half[1]}
        </small>
      ) : null}
      </span>
      {tail}
    </span>
  )
}

/**
 * Goal watch on the board, in plain words. A match in play adds a line under its calls: the minute (a red card after
 * it), then "Goal by full time 57% usual 51%". Each alert is a small notice under it; a finished match keeps only its
 * alerts, and most matches never have one.
 */
function GoalWatchRow({
  w,
  now,
  live,
  names,
}: {
  w: MatchWatch
  now: number
  live: boolean
  names: readonly [string, string]
}) {
  const opens = w.alerts.filter((a) => a.outcome === 'open')
  const settled = w.alerts.filter((a) => a.outcome !== 'open').reverse()
  // An open goal alert already says the chance; the line comes back once it settles.
  const chance = live && !opens.some((a) => a.target === 'ht' || a.target === 'ft') ? chanceNow(w) : null
  const age = stalledFor(w, now)
  return (
    <>
      {live ? (
        <span className={`md-gw-min${age || w.phase === 'HT' ? ' md-gw-min-quiet' : ''}`} aria-hidden="true">
          <span className="num">{liveClockOf(w)}</span>
          <RedCard n={w.reds} />
        </span>
      ) : null}
      {/* Nothing to say yet (no line, no alert): no empty band under the calls. */}
      {chance || age || w.alerts.length ? (
        <span className={live ? 'md-gw' : 'md-gw md-gw-over'} aria-hidden="true">
          {chance || age ? (
            <span className="md-gw-line">
              {chance ? (
                <>
                  <span className="md-gw-what">{chance.target === 'ht' ? 'Goal by half time' : 'Goal by full time'}</span>
                  <b className="num">
                    {livePct(chance.said)}
                    <span className="md-pc">%</span>
                  </b>
                  <span className="md-gw-usual">
                    usual <span className="num">{livePct(chance.usual)}%</span>
                  </span>
                </>
              ) : null}
              {age ? (
                <span className="md-gw-age">
                  <span className="num">{age}</span> min ago
                </span>
              ) : null}
            </span>
          ) : null}
          {opens.map((a) => (
            <GoalAlert key={a.target} alert={a} names={names} />
          ))}
          {settled.map((a) => (
            <GoalAlert key={a.target} alert={a} names={names} />
          ))}
        </span>
      ) : null}
    </>
  )
}

function Row({
  view,
  penOk,
  settled,
  kinds,
  ko,
  selected,
  onPoint,
  onLeave,
  onOpen,
  legs = [],
  pointed = false,
  onLight,
  open = false,
  onToggle,
  now,
}: {
  /** The clock (goal watch: how long ago the feed last moved). */
  now: number
  view: MatchView
  /** Results: the row's strip is open. */
  open?: boolean
  /** Results: a tap on a played row opens or closes its strip in place. */
  onToggle?: (id: string) => void
  /** This match's Kupon legs, if any. */
  legs?: readonly BoardLeg[]
  /** Its leg is pointed at on a slip (or the row itself is). */
  pointed?: boolean
  onLight?: (id: string | null) => void
  penOk: boolean
  settled: boolean
  kinds: Kinds
  /** The kickoff, on the first row of its slot (wide screens). */
  ko?: string
  selected: boolean
  onPoint: (id: string, wait: boolean) => void
  onLeave: () => void
  onOpen: (id: string) => void
}) {
  const { codes } = useNotation()
  const { match, answer } = view
  const call = answer.call
  const near = answer.nearest
  // With a plate on, the kinds it leaves out step back: hidden, the Solid's place kept by a small dot.
  const showSolid = !anyKind(kinds) || kinds.solid
  const whyNot = anyKind(kinds) && !kinds.why ? null : answer.whyNot
  const twist = anyKind(kinds) && !kinds.twist ? null : answer.plotTwist
  const lit = call ? backs(call.kind) : whyNot ? backs(whyNot.kind) : null
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  // A played match shows its score and whether the call landed on the Matchday too, not only on Results.
  const over = settled || Boolean(match.result)
  const score = over ? match.result?.ft : undefined
  const half = over ? match.result?.ht : undefined
  const outcome = over ? outcomeOf(call, match) : undefined
  const whyOutcome = over ? outcomeOf(whyNot, match) : undefined
  const twistOutcome = over ? outcomeOf(twist, match) : undefined
  const winner = score ? (score[0] > score[1] ? 0 : score[0] < score[1] ? 1 : -1) : -1
  // Goal watch: a match in play shows the feed's score between the clubs and its line under the calls; a finished
  // one keeps only the alerts it raised. Matchday only (Results tells the whole match its own way).
  const watch = useMatchWatch(match.id)
  const playing = Boolean(watch && !over && inPlay(watch, now))
  const liveScore = playing ? watch?.score : undefined
  const gw = Boolean(watch && !settled && (playing || watch.alerts.length))

  const said = (bet: Bet, kind: string, out?: 'landed' | 'missed') =>
    `${kind}: ${betWords(bet.kind, match, codes)}${kind === 'Plot twist' ? `, ${twistWords(bet.kind, match)}` : ''}, ours ${ourPct(bet.ours)}%${bet.usual !== null ? `, usually ${ourPct(bet.usual)}%` : ''}, ${bet.odds.toFixed(2)}${out ? `, ${out === 'landed' ? 'happened' : 'did not happen'}` : ''}`

  // One call: its name, then iddaa and ours in fixed slots, so the figures stand in columns down the board.
  // A Kupon leg on a shown call gets its figure on that call; any other leg gets a line of its own (legLine).
  const onLine = (bet: Bet) => legs.find((l) => l.leg.key === bet.key)?.targets
  const CLASS = { solid: 'md-call md-call-solid', why: 'md-call md-call-air', twist: 'md-call md-call-tw' }
  const callLine = (bet: Bet, kind: Kind, out?: 'landed' | 'missed') => (
    <span
      className={`${CLASS[kind]}${out ? ` md-call-${out}` : ''}`}
      aria-label={
        (kind === 'why'
          ? said(bet, call ? 'Why not, the sharper version' : 'Why not', out)
          : kind === 'twist'
            ? said(bet, 'Plot twist', out)
            : said(bet, 'Solid', out)) + inKupon(onLine(bet))
      }
    >
      <span className="md-bet">
        <BetGlyph kind={bet.kind} grid={grid} size={kind === 'solid' ? 24 : 20} walk={kind === 'twist' && out ? walkOf(bet.kind, match.result) : undefined} />
        <span className="md-bet-name">
          <BetName kind={bet.kind} match={match} />
        </span>
        <Figs targets={onLine(bet) ?? []} />
        {/* In the name's own cell, so the figures keep their columns on wide screens too. */}
        {kind === 'twist' ? <span className="md-kind md-kind-tw">Plot twist</span> : null}
      </span>
      {kind === 'why' ? <span className="md-kind">Why not</span> : null}
      <span className="md-odds num">{bet.odds.toFixed(2)}</span>
      <span className="md-ours num">
        {ourPct(bet.ours)}
        <span className="md-pc">%</span>
        {out ? (
          <span className={`md-out md-out-${out}`} aria-hidden="true">
            {out === 'missed' ? <X size={12} weight="bold" /> : null}
          </span>
        ) : null}
      </span>
    </span>
  )

  const solid = Boolean(call && showSolid)
  // On Results, how the first lost call (Solid, Why not, Plot twist) was lost: facts from the match, under the calls.
  const lost = settled
    ? (
        [
          [solid && outcome === 'missed' ? call : null, 'solid'],
          [whyOutcome === 'missed' ? whyNot : null, 'why'],
          [twistOutcome === 'missed' ? twist : null, 'tw'],
        ] as const
      ).find(([bet]) => bet)
    : undefined
  const loss = lost?.[0] ? lossLine(lost[0].kind, match) : null
  // The strip draws the minutes of the call it tells about: the lost one, else the row's first call.
  const told = lost?.[0] ?? (solid ? call : null) ?? whyNot ?? twist
  const toggles = Boolean(settled && onToggle && match.result)
  const stripOpen = toggles && open
  const stripId = `hw-${match.id}`
  const shownKeys = [solid ? call?.key : undefined, whyNot?.key, twist?.key]
  const ownLines = legs.filter((l) => !shownKeys.includes(l.leg.key))
  const legLine = ({ leg, targets }: BoardLeg) => (
    <span
      key={leg.key}
      className="md-call md-call-kp"
      aria-label={`Kupon leg: ${betWords(leg.kind, match, codes)}, ours ${pct(leg.ours)}%, ${leg.odds.toFixed(2)}${inKupon(targets)}`}
    >
      <span className="md-bet">
        <BetGlyph kind={leg.kind} grid={grid} size={20} />
        <span className="md-bet-name">
          <BetName kind={leg.kind} match={match} />
        </span>
        <Figs targets={targets} />
      </span>
      <span className="md-odds num">{leg.odds.toFixed(2)}</span>
      <span className="md-ours num">
        {pct(leg.ours)}
        <span className="md-pc">%</span>
      </span>
    </span>
  )
  // No Solid: the Solid's place says why, quietly. Price too short says no call on its own.
  const quiet = solid ? null : answer.short && showSolid ? 'price too short' : whyNot || twist ? null : 'No call'

  // The "why not" is played from the Solid's place, or from the price-too-short ring, else from 1.3 times usual.
  const ground = call ? lineAt(call) : near ? lineAt(near) : -2.2
  const from = call || answer.short ? ground : 3
  const classes = ['md-row', 'md-grid']
  if (solid) classes.push('md-row-solid')
  else if (whyNot) classes.push('md-row-air')
  else if (!twist) classes.push('md-row-nobet')
  if (twist) classes.push(solid || whyNot ? 'md-row-tw' : 'md-row-tw md-row-tw-alone')
  if (twistOutcome === 'landed') classes.push('md-row-tw-landed')
  if (solid && whyNot) classes.push('md-row-both')
  if (quiet) classes.push('md-row-quiet')
  if (whyNot && !call && !answer.short) classes.push('md-row-bare')
  if (selected) classes.push('md-row-sel')
  if (ko) classes.push('md-row-first')
  if (ownLines.length) classes.push('md-row-kp')
  if (gw) classes.push('md-row-gw')
  if (pointed) classes.push('kp-lit')
  if (loss || stripOpen) classes.push('lx-row')
  if (stripOpen) classes.push('hw-row')
  const light = (on: boolean) => {
    if (legs.length) onLight?.(on ? match.id : null)
  }

  return (
    <li
      className={classes.join(' ')}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return
        onPoint(match.id, true)
        light(true)
      }}
      onPointerLeave={() => {
        onLeave()
        light(false)
      }}
    >
      <a
        className="md-open"
        href={matchHref(match.id)}
        aria-label={
          (score
            ? `${match.home.short} ${score[0]}, ${match.away.short} ${score[1]}${half ? `, half time ${half[0]}-${half[1]}` : ''}`
            : `${match.home.short} v ${match.away.short}`) + (gw && watch ? `. ${watchWords(watch, now, [match.home.short, match.away.short])}` : '')
        }
        onFocus={() => {
          onPoint(match.id, false)
          light(true)
        }}
        onBlur={() => light(false)}
        aria-expanded={toggles ? stripOpen : undefined}
        aria-controls={stripOpen ? stripId : undefined}
        onClick={(e) => {
          if (toggles) {
            e.preventDefault()
            onToggle?.(match.id)
          } else onOpen(match.id)
        }}
      />
      {ko ? (
        <span className="md-ko-cell num" aria-hidden="true">
          {ko}
        </span>
      ) : null}
      <Teams
        match={match}
        score={score ?? liveScore}
        half={half}
        winner={liveScore ? -1 : winner}
        lit={lit}
        tail={
          quiet ? (
            <span
              className={quiet === 'No call' ? 'md-quiet' : 'md-quiet md-quiet-short'}
              aria-label={quiet === 'No call' ? undefined : whyNot ? 'Solid: no call, price too short' : 'No call, price too short'}
            >
              {quiet}
            </span>
          ) : null
        }
      />
      <UsualLine
        at={ground}
        isCall={Boolean(call)}
        ghost={Boolean(call) && !showSolid}
        mark={Boolean(call || !whyNot || answer.short)}
        outcome={outcome}
        air={whyNot ? { at: lineAt(whyNot), from, outcome: whyOutcome } : undefined}
        twist={twist ? { at: lineAt(twist), outcome: twistOutcome } : undefined}
      >
        {penOk && outcome === 'landed' ? <PenRing /> : null}
      </UsualLine>
      {solid && call ? callLine(call, 'solid', outcome) : null}
      {whyNot ? callLine(whyNot, 'why', whyOutcome) : null}
      {ownLines.map(legLine)}
      {twist ? callLine(twist, 'twist', twistOutcome) : null}
      {gw && watch ? <GoalWatchRow w={watch} now={now} live={playing} names={[match.home.short, match.away.short]} /> : null}
      {gw ? <span className="usual-line md-line-only md-gw-lane" aria-hidden="true" /> : null}
      {loss || stripOpen ? <span className="usual-line md-line-only lx-lane" aria-hidden="true" /> : null}
      {loss ? <LossLine line={loss} match={match} className={`lx-at-${lost?.[1]}`} /> : null}
      {stripOpen ? (
        <HowItWent
          match={match}
          id={stripId}
          ours={told ? backs(told.kind) : null}
          minutes={told ? minutesOf(told.kind) : undefined}
          outcome={told ? outcomeOf(told, match) : undefined}
          onOpen={() => onOpen(match.id)}
        />
      ) : null}
    </li>
  )
}

/** The pointed match, beside the board on wide screens: its lantern, each call at full size, and the way in. */
function Pane({ view, settled, timeZone, top }: { view: MatchView; settled: boolean; timeZone?: string; top?: ReactNode }) {
  const { match, answer } = view
  const grid = match.ours.score_grid_home_rows_away_cols_0to4
  const call = answer.call
  const whyNot = answer.whyNot
  const twist = answer.plotTwist
  const shown = call ?? whyNot ?? answer.nearest
  const score = settled ? match.result?.ft : undefined
  const lit = call ? backs(call.kind) : whyNot ? backs(whyNot.kind) : null
  const figs = (bet: Bet) => (
    <p className="md-pane-figs">
      <span>
        <b className="num">{bet.odds.toFixed(2)}</b>
        <small>iddaa</small>
      </span>
      <span>
        <b className="num">
          {ourPct(bet.ours)}
          <span className="md-pc">%</span>
        </b>
        <small>ours</small>
      </span>
      {bet.usual !== null ? (
        <span className="md-pane-usual">
          <b className="num">
            {ourPct(bet.usual)}
            <span className="md-pc">%</span>
          </b>
          <small>usual</small>
        </span>
      ) : null}
    </p>
  )
  const block = (bet: Bet, kind: Kind) => (
    <section className={kind === 'solid' ? 'md-pane-call' : `md-pane-call md-pane-air${kind === 'twist' ? ' md-pane-tw' : ''}`} key={kind}>
      <h3 className="md-pane-kind">
        <KindGlyph kind={kind} />
        {KIND_NAME[kind]}
      </h3>
      <p className="md-pane-bet">
        <BetGlyph kind={bet.kind} grid={grid} size={kind === 'solid' ? 26 : 22} />
        <span>
          <BetName kind={bet.kind} match={match} />
        </span>
      </p>
      {figs(bet)}
    </section>
  )
  return (
    <aside className="md-pane" aria-label={`${match.home.short} v ${match.away.short}`}>
      {top}
      <div className="md-pane-in" key={match.id}>
        <div className="md-pane-top">
          <div className="md-pane-who">
            <p className="md-pane-meta">
              <span className="num">{clockOf(kickoffOf(match), timeZone)}</span> · {match.league}
            </p>
            <div className="md-pane-teams">
              {[match.home, match.away].map((club, i) => (
                <span key={i} className="md-pane-team">
                  <Crest club={club} lit={lit === (i === 0 ? 'home' : 'away')} size={30} />
                  <span>{club.short}</span>
                  {score ? <b className="num">{score[i]}</b> : null}
                </span>
              ))}
            </div>
          </div>
          <Lantern grid={grid} region={shown ? regionOf(shown.kind) : null} isCall={Boolean(call || whyNot)} width={176} />
        </div>
        {call ? block(call, 'solid') : null}
        {whyNot ? block(whyNot, 'why') : null}
        {!call && !whyNot ? (
          <section className="md-pane-call md-pane-none">
            <h3 className="md-pane-kind">{answer.short ? 'price too short' : 'No call'}</h3>
            {answer.nearest ? (
              <>
                <p className="md-pane-bet">
                  <BetGlyph kind={answer.nearest.kind} grid={grid} size={24} />
                  <span>
                    <BetName kind={answer.nearest.kind} match={match} />
                  </span>
                </p>
                {figs(answer.nearest)}
              </>
            ) : null}
          </section>
        ) : null}
        {twist ? block(twist, 'twist') : null}
        <a className="md-pane-open" href={matchHref(match.id)}>
          Open match
          <ArrowRight size={16} weight="bold" aria-hidden="true" />
        </a>
      </div>
    </aside>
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
  // Matchday looks ahead from today (a day stays until its last match ends); Results look back over the played days.
  const days = useMemo(
    () => (settled ? daysOf(data.matches.filter((m) => m.result), timeZone) : daysAhead(daysOf(data.matches, timeZone), now)),
    [data, timeZone, settled, now],
  )
  const [league, setLeague] = useState<string | null>(null)
  const [kinds, setKinds] = useState(readKinds)
  // The pane's match: the row you point at (mouse, after a short wait) or focus; Back restores the row you opened.
  const [picked, setPicked] = useState<string | null>(pickedOnBack)
  // Results: the rows whose strip is open, each on its own.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(openOnBack()))
  const onToggle = (id: string) => {
    const next = new Set(opened)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setOpened(next)
    try {
      window.history.replaceState({ ...(window.history.state ?? {}), [OPEN_KEY]: [...next] }, '')
    } catch {
      // Not kept; Back shows the rows closed.
    }
  }
  // The match lit from a Kupon leg or its row: both light together.
  const [lit, setLit] = useState<string | null>(null)
  const wait = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(wait.current), [])
  // The pane starts level with the board, not with the page's title: its top follows the sheet's.
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const place = () => {
      const sheet = el.querySelector('.md-sheet')
      if (sheet) el.style.setProperty('--sheet-top', `${Math.round(sheet.getBoundingClientRect().top - el.getBoundingClientRect().top)}px`)
    }
    place()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(place)
    watch.observe(el)
    return () => watch.disconnect()
  })
  // Back from a match: its row has the focus again, so the keyboard and the eye pick up where they left.
  useEffect(() => {
    const id = pickedOnBack()
    if (id) document.querySelector<HTMLAnchorElement>(`.md-open[href="${matchHref(id)}"]`)?.focus()
  }, [])
  const pickKinds = (next: Kinds) => {
    setKinds(next)
    saveKinds(next)
  }
  // Results open on the last day with a settled call, not on a today where nothing has been decided yet.
  const settledCall = (m: Match) => {
    const a = views.get(m.id)?.answer
    return Boolean(m.result && (a?.call || a?.whyNot || a?.plotTwist))
  }
  const day =
    days.find((d) => d.date === routeDay) ?? (settled ? resultsOpeningDay(days, settledCall) : (openingDay(days, now, timeZone) ?? days[0]))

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
  // The board's pick: the one you pointed at, else the day's first call, else its first match.
  const firstCall = groups.flatMap((g) => g.matches).find((m) => views.get(m.id)?.answer.call ?? views.get(m.id)?.answer.whyNot)
  const pickedView = views.get(picked && shown.some((m) => m.id === picked) ? picked : (firstCall ?? shown[0])?.id ?? '')
  const onPoint = (id: string, delay: boolean) => {
    window.clearTimeout(wait.current)
    if (!window.matchMedia?.(WIDE).matches) return
    if (delay) wait.current = window.setTimeout(() => setPicked(id), POINT_WAIT)
    else setPicked(id)
  }
  const onLeave = () => window.clearTimeout(wait.current)
  // The row you open is kept on this page's history entry, so Back shows it in the pane again.
  const onOpen = (id: string) => {
    try {
      window.history.replaceState({ ...(window.history.state ?? {}), [PICK_KEY]: id }, '')
    } catch {
      // Not kept; Back shows the day's first call.
    }
  }
  const slot = settled ? null : nowSlot(groups, day, now, timeZone)
  const today = dateOf(now, timeZone)
  const count = (matches: typeof day.matches, kind: 'call' | 'whyNot' | 'plotTwist') => matches.filter((m) => views.get(m.id)?.answer[kind]).length
  const solids = count(day.matches, 'call')
  // Older files and the sample have no Kupons at all: nothing is drawn, not an empty slip.
  const kupons = settled || !data.kupons ? null : data.kupons.filter((k) => k.day === day.date)
  const boardLegs = legsByMatch(kupons ?? [])
  const point: Pointing = {
    lit,
    onLight: setLit,
    onPick: (id) => {
      setPicked(id)
      const row = document.querySelector(`.md-open[href="${matchHref(id)}"]`)?.closest('li')
      const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      row?.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' })
    },
  }
  const kuponProps = kupons && { kupons, views, now, day: day.date, record: data.kupon_record_2014_26, timeZone, point }
  const whyNots = count(day.matches, 'whyNot')
  const twists = count(day.matches, 'plotTwist')
  // Results: the day's scorecard as the odds job wrote it, else scored here from the same frozen answers.
  const card = settled ? (data.scorecards?.[day.date] ?? scorecardOf(views.values(), data.kupons ?? [], day.date, now, '')) : null
  const dayLong = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(
    Date.parse(`${day.date}T12:00:00Z`),
  )
  const leaguesPlayed = new Set(day.matches.filter((m) => m.result).map((m) => m.league)).size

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

  // The column head: the lane's scale, then each kind once, over its own figures.
  const colhead = (
    <div className="md-colhead md-grid" aria-hidden="true">
      <span className="usual-line md-line-only">
        <span className="md-needs">usual</span>
        <span className="md-plus3 num">×1.3</span>
        <span className="md-x2 num">×2</span>
      </span>
      {(['solid', 'why'] as const).map((kind) => (
        <span key={kind} className={kind === 'why' ? 'md-ch md-ch-air' : 'md-ch md-ch-solid'}>
          <span className="md-ch-kind">
            <KindGlyph kind={kind} size={14} />
            {KIND_NAME[kind]}
          </span>
          <b className="md-odds">{data.odds_source}</b>
          <span className="md-ours">ours</span>
        </span>
      ))}
    </div>
  )

  return (
    <div ref={root} className={['md', pickedView ? 'md-with-pane' : '', shown.some((m) => m.result) ? 'md-has-results' : ''].filter(Boolean).join(' ')}>
      <div className="md-main">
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
          const t = count(d.matches, 'plotTwist')
          const tLanded = settled && d.matches.some((m) => outcomeOf(views.get(m.id)?.answer.plotTwist ?? null, m) === 'landed')
          return (
            <button
              key={d.date}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-label={`${d.weekday} ${d.day}${!settled && d.date === today ? ', today' : ''}: ${s} Solid, ${w} Why not, ${t ? `${t} Plot twist${tLanded ? ', one landed' : ''}, ` : ''}in ${d.matches.length} matches`}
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
                {t ? (
                  <span className={tLanded ? 'md-day-tw md-day-tw-landed' : 'md-day-tw'} aria-hidden="true">
                    <KindGlyph kind="twist" size={12} />
                    <span className="num">{t}</span>
                  </span>
                ) : null}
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

      {card ? <DayScorecard card={card} data={data} dayLong={dayLong} leaguesPlayed={leaguesPlayed} /> : null}

      {kuponProps ? (
        <div className="kp-phone">
          <KuponStubs key={day.date} {...kuponProps} />
        </div>
      ) : null}

      <div className={twists ? 'md-leagues md-leagues-tw' : 'md-leagues'} role="group" aria-label="Leagues">
        <button type="button" className="md-plate" aria-pressed={kinds.solid} onClick={() => pickKinds({ ...kinds, solid: !kinds.solid })}>
          <KindGlyph kind="solid" />
          Solid <span className="num">{solids}</span>
        </button>
        <button type="button" className="md-plate" aria-pressed={kinds.why} onClick={() => pickKinds({ ...kinds, why: !kinds.why })}>
          <KindGlyph kind="why" />
          Why not <span className="num">{whyNots}</span>
        </button>
        {twists ? (
          <button type="button" className="md-plate" aria-pressed={kinds.twist} onClick={() => pickKinds({ ...kinds, twist: !kinds.twist })}>
            <KindGlyph kind="twist" />
            Plot twist <span className="num">{twists}</span>
          </button>
        ) : null}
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

      {shown.length ? (
          <div className="md-sheet">
            {colhead}
            <ol className="md-list">
              {groups.flatMap((g, i) => [
                ...(slot === i ? [nowLine] : []),
                <li className="md-channel md-grid" key={`ko-${g.kickoff}`}>
                  <span className="md-ko num">{clockOf(g.kickoff, timeZone)}</span>
                  <span className="usual-line md-line-only" aria-hidden="true" />
                </li>,
                ...g.matches.map((m, j) => {
                  const view = views.get(m.id)
                  return view ? (
                    <Row
                      key={m.id}
                      view={view}
                      penOk={settled && m.id === ringFor}
                      settled={settled}
                      kinds={kinds}
                      ko={j === 0 ? clockOf(g.kickoff, timeZone) : undefined}
                      selected={view === pickedView}
                      onPoint={onPoint}
                      onLeave={onLeave}
                      onOpen={onOpen}
                      legs={boardLegs.get(m.id)}
                      pointed={lit === m.id}
                      onLight={setLit}
                      open={opened.has(m.id)}
                      onToggle={settled ? onToggle : undefined}
                      now={now}
                    />
                  ) : null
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
          </div>
      ) : (
        <p className="md-empty">
          No calls on this day.{' '}
          <button type="button" className="md-empty-all" onClick={() => pickKinds(NO_KINDS)}>
            Show all <span className="num">{day.matches.length}</span> matches
          </button>
        </p>
      )}
      </div>
      {pickedView && shown.length ? (
        <Pane view={pickedView} settled={settled} timeZone={timeZone} top={kuponProps ? <KuponSlips key={day.date} {...kuponProps} /> : null} />
      ) : null}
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
