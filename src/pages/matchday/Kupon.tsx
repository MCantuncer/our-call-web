import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BetGlyph } from '../../components/BetGlyph'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { HowItWent } from '../../components/HowItWent'
import { LossLine } from '../../components/LossLine'
import { betWords } from '../../lib/betWords'
import { backs } from '../../lib/bets'
import type { KuponReplayRow, Match } from '../../lib/football'
import { kickoffOf, kuponView, type DroppedLeg, type Kupon, type KuponLeg, type KuponView, type LegState } from '../../lib/kupons'
import { lossLine, minutesOf } from '../../lib/lossLine'
import { clockOf } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { matchHref } from '../../lib/route'
import type { MatchView } from '../../lib/views'
import './Kupon.css'

/**
 * The day's two Kupons as paper slips. Before the first kickoff a slip sits glued to its pad; at the first kickoff
 * it is torn off; a lost slip is torn across under the leg that lost it. Phones get two stubs that open one sheet;
 * the desktop pane shows both slips whole.
 */

const pct = (x: number) => Math.round(x * 100)
const WIDE = '(min-width: 1280px)'

/** Pointing links between a slip and the board: the leg and its row light together. */
export interface Pointing {
  /** The match lit now, from either side. */
  lit: string | null
  onLight: (match: string | null) => void
  /** Wide screens: show the leg's match in the pane. */
  onPick?: (match: string) => void
}
const OPEN_KEY = 'kp-open-'
const STATE_WORD: Record<LegState, string> = { wait: 'to come', live: 'kicked off', in: 'landed', out: 'lost' }

/** A leg's state, by shape as well as colour: ring to come, half live, dot landed, cross lost. */
export function KuponMark({ state, i = 0, className = 'kp-mk' }: { state: LegState; i?: number; className?: string }) {
  return (
    <svg className={className} style={{ '--i': i } as CSSProperties} viewBox="0 0 14 14" aria-hidden="true">
      {state === 'in' ? (
        <circle className="mk-dot" cx="7" cy="7" r="5.6" />
      ) : state === 'out' ? (
        <path className="mk-x" d="M2.6 2.6 11.4 11.4M11.4 2.6 2.6 11.4" />
      ) : state === 'live' ? (
        <g className="mk-live">
          <circle className="mk-half-ring" cx="7" cy="7" r="5" />
          <path className="mk-half" d="M7 1.2A5.8 5.8 0 0 0 7 12.8Z" />
        </g>
      ) : (
        <circle className="mk-ring" cx="7" cy="7" r="5" />
      )}
    </svg>
  )
}

/** The scale every slip shares: log odds up to 14, so 5+ and 12+ read on one ruler. */
const XMAX = Math.log(14)

/**
 * The route: one segment per leg, as long as the leg's price (log scale), as thick as the chance still standing.
 * The gold tick is the target; a lost leg breaks it, and the legs after it go grey.
 */
export function KuponRoute({ view, w = 160, h = 16 }: { view: KuponView; w?: number; h?: number }) {
  const x = (o: number) => (Math.log(o) / XMAX) * w
  let run = 1
  let chance = 1
  let broke = false
  const segs = view.legs.map(({ leg, state }, i) => {
    const a = x(run)
    run *= leg.odds
    chance *= leg.ours
    const b = x(run)
    const t = Math.max(1.25, 15 * chance)
    const cls = broke ? 'kp-seg' : `kp-seg kp-seg-${state}`
    if (state === 'out') broke = true
    return (
      <rect
        key={leg.match}
        className={cls}
        style={{ '--i': i } as CSSProperties}
        x={(a + (i ? 1.5 : 0)).toFixed(1)}
        y={(h / 2 - t / 2).toFixed(2)}
        width={Math.max(1, b - a - (i ? 1.5 : 0)).toFixed(1)}
        height={t.toFixed(2)}
        rx={Math.min(1.5, t / 2).toFixed(2)}
      />
    )
  })
  const tx = x(view.kupon.target).toFixed(1)
  return (
    <svg className="kp-route" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <line className="kp-tick" x1={tx} x2={tx} y1="0" y2={h} />
      {segs}
    </svg>
  )
}

function Underline({ w }: { w: number }) {
  return (
    <svg className="pen" width={w + 8} height="8" viewBox={`0 0 ${w + 8} 8`} aria-hidden="true">
      <path pathLength={1} d={`M1,4.6 C${w * 0.28},6.4 ${w * 0.62},2.2 ${w + 7},3.8`} />
    </svg>
  )
}

const era = (s: string) => `${s.slice(0, 4)}–${s.slice(-2)}`

interface SlipProps {
  view: KuponView
  /** The other target's Kupon: a leg on both gets the other's figure. */
  other?: Kupon
  views: Map<string, MatchView>
  record?: KuponReplayRow
  timeZone?: string
  id: string
  point?: Pointing
}

function Leg({
  leg,
  state,
  i,
  other,
  views,
  timeZone,
  point,
  open = false,
  onToggle,
}: {
  leg: KuponLeg
  state: LegState
  i: number
  other?: Kupon
  views: Map<string, MatchView>
  timeZone?: string
  point?: Pointing
  /** A played leg's 0-90′ strip is open under it. */
  open?: boolean
  onToggle?: (match: string) => void
}) {
  const { codes } = useNotation()
  const view = views.get(leg.match)
  // The leg carries its clubs and bet, so it reads right even once its match has left the file.
  const result = leg.result ?? view?.match.result
  const match: Match = { ...(view?.match ?? (leg as unknown as Match)), ...(result ? { result } : {}) }
  // A played leg opens its strip in place; one still to play (or still on) opens its match as before.
  const played = Boolean(result) && (state === 'in' || state === 'out')
  const toggles = played && Boolean(onToggle)
  const stripId = `kp-hw-${leg.match}-${leg.key}`
  const loss = state === 'out' && result ? lossLine(leg.kind, match) : null
  const grid = view?.match.ours.score_grid_home_rows_away_cols_0to4 ?? [[0]]
  const shared = other?.legs.some((l) => l.match === leg.match && l.key === leg.key)
  const score = result ? `${result.ft[0]}–${result.ft[1]}` : null
  const ko = clockOf(kickoffOf(leg), timeZone)
  const label = `${betWords(leg.kind, match, codes)}, ${leg.home.short} v ${leg.away.short} ${ko}, iddaa ${leg.odds.toFixed(2)}, ours ${pct(leg.ours)}%, ${STATE_WORD[state]}${score ? `, ${score}` : ''}${shared ? `, also in Kupon ${other?.target}+` : ''}`
  return (
    <li>
      <a
        className={point?.lit === leg.match ? 'kp-leg kp-lit' : 'kp-leg'}
        href={matchHref(leg.match)}
        aria-label={label}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') point?.onLight(leg.match)
        }}
        onPointerLeave={() => point?.onLight(null)}
        onFocus={() => point?.onLight(leg.match)}
        onBlur={() => point?.onLight(null)}
        aria-expanded={toggles ? open : undefined}
        aria-controls={toggles && open ? stripId : undefined}
        onClick={(e) => {
          if (toggles) {
            e.preventDefault()
            onToggle?.(leg.match)
            return
          }
          // Wide screens: the leg's match opens in the pane beside its row; elsewhere the link opens the match.
          if (point?.onPick && window.matchMedia?.(WIDE).matches) {
            e.preventDefault()
            point.onPick(leg.match)
          }
        }}
      >
        <span className="kp-leg-m">
          <b>{result ? 'FT' : ko}</b>
          <Crest club={leg.home} size={16} />
          <span className="kp-club">{leg.home.short}</span>
          {score ? <span className="kp-sc">{score}</span> : <span className="kp-dash">–</span>}
          <Crest club={leg.away} size={16} />
          <span className="kp-club">{leg.away.short}</span>
          {shared ? <span className="kp-fig">{other?.target}+</span> : null}
        </span>
        <KuponMark state={state} i={i} />
        <span className="kp-leg-b">
          <BetGlyph kind={leg.kind} grid={grid} size={18} />
          <span>
            <BetName kind={leg.kind} match={match} />
          </span>
        </span>
        <span className="kp-odds num">{leg.odds.toFixed(2)}</span>
        <span className="kp-ours num">
          {pct(leg.ours)}
          <span className="md-pc">%</span>
        </span>
      </a>
      {loss ? <LossLine line={loss} match={match} className="kp-loss" /> : null}
      {toggles && open ? (
        <HowItWent
          match={match}
          id={stripId}
          ours={backs(leg.kind)}
          minutes={minutesOf(leg.kind)}
          outcome={state === 'in' ? 'landed' : 'missed'}
        />
      ) : null}
    </li>
  )
}

/** A leg an earlier run had on this slip, struck by the pen: kept for the day, so a change never goes unseen. */
function Was({ dropped, views, timeZone }: { dropped: DroppedLeg; views: Map<string, MatchView>; timeZone?: string }) {
  const { codes } = useNotation()
  const { leg, at } = dropped
  const view = views.get(leg.match)
  const match = view?.match ?? (leg as unknown as Match)
  const grid = view?.match.ours.score_grid_home_rows_away_cols_0to4 ?? [[0]]
  const run = clockOf(Date.parse(at), timeZone)
  return (
    <li className="kp-was">
      <div
        className="kp-leg"
        role="group"
        aria-label={`Taken off after the ${run} run: ${betWords(leg.kind, match, codes)}, ${leg.home.short} v ${leg.away.short}, ${leg.odds.toFixed(2)}, ours ${pct(leg.ours)}%`}
      >
        <span className="kp-leg-m">
          <b>{clockOf(kickoffOf(leg), timeZone)}</b>
          <Crest club={leg.home} size={16} />
          <span className="kp-club">{leg.home.short}</span>
          <span className="kp-dash">–</span>
          <Crest club={leg.away} size={16} />
          <span className="kp-club">{leg.away.short}</span>
        </span>
        <span className="kp-leg-b">
          <BetGlyph kind={leg.kind} grid={grid} size={18} />
          <span>
            <BetName kind={leg.kind} match={match} />
          </span>
        </span>
        <span className="kp-odds num">{leg.odds.toFixed(2)}</span>
        <span className="kp-ours num">
          {pct(leg.ours)}
          <span className="md-pc">%</span>
        </span>
        <svg className="pen kp-strike" viewBox="0 0 246 12" preserveAspectRatio="none" aria-hidden="true">
          <path pathLength={1} d="M1,8.5 C72,6.6 168,5 245,3" />
        </svg>
      </div>
    </li>
  )
}

/** True for a moment after the slip leaves the pad with the page open, so the tear plays once and only then. */
function useTearing(state: KuponView['state']): boolean {
  const was = useRef(state)
  const [tearing, setTearing] = useState(false)
  useEffect(() => {
    const before = was.current
    was.current = state
    if (before !== 'waiting' || state === 'waiting') return
    setTearing(true)
    const done = window.setTimeout(() => setTearing(false), 800)
    return () => window.clearTimeout(done)
  }, [state])
  return tearing
}

function Sheet({ view, other, views, record, timeZone, id, point }: SlipProps) {
  const k = view.kupon
  const tearing = useTearing(view.state)
  // The leg that tore the slip shows how it went as the sheet opens; a tap on any played leg opens or closes its own.
  const [opened, setOpened] = useState<Set<string>>(() => new Set(view.lostAt >= 0 ? [view.legs[view.lostAt].leg.match] : []))
  // A slip that loses while the page is open opens the leg that lost it too.
  const lostMatch = view.lostAt >= 0 ? view.legs[view.lostAt].leg.match : null
  const [seenLost, setSeenLost] = useState(lostMatch)
  if (lostMatch !== seenLost) {
    setSeenLost(lostMatch)
    if (lostMatch) setOpened((prev) => new Set(prev).add(lostMatch))
  }
  const onToggle = (m: string) =>
    setOpened((prev) => {
      const next = new Set(prev)
      if (next.has(m)) next.delete(m)
      else next.add(m)
      return next
    })
  const line =
    view.state === 'landed' ? (
      <p className="kp-line">
        <span className="kp-line-end">
          <KuponMark state="in" className="kp-mk kp-mk-line" />
          Landed
          <Underline w={64} />
        </span>
      </p>
    ) : view.state === 'lost' ? (
      <p className="kp-line">
        <span className="kp-line-end">
          <KuponMark state="out" className="kp-mk kp-mk-line" />
          Lost
        </span>
      </p>
    ) : view.state === 'live' ? (
      <p className="kp-line">
        Locked <b className="num">{clockOf(view.locks, timeZone)}</b>
      </p>
    ) : (
      <p className="kp-line">
        Made <b className="num">{clockOf(Date.parse(k.at), timeZone)}</b>
        <span aria-hidden="true">·</span>
        locks <b className="num">{clockOf(view.locks, timeZone)}</b>
      </p>
    )
  // The legs and any the slip dropped, in kickoff order; a dropped leg stands just before what came after it.
  const rows: ({ was: DroppedLeg } | { i: number })[] = view.legs.map((_, i) => ({ i }))
  for (const d of k.dropped ?? []) {
    const at = rows.findIndex((r) => 'i' in r && kickoffOf(view.legs[r.i].leg) > kickoffOf(d.leg))
    rows.splice(at < 0 ? rows.length : at, 0, { was: d })
  }
  const legs = (from: number, to?: number) =>
    rows.slice(from, to).map((r) => {
      if ('was' in r) return <Was key={`was-${r.was.leg.match}-${r.was.leg.key}`} dropped={r.was} views={views} timeZone={timeZone} />
      const { leg, state } = view.legs[r.i]
      return (
        <Leg
          key={leg.match}
          leg={leg}
          state={state}
          i={r.i}
          other={other}
          views={views}
          timeZone={timeZone}
          point={point}
          open={opened.has(leg.match)}
          onToggle={onToggle}
        />
      )
    })
  const rec = record ? (
    <p className="kp-rec">
      <span>
        <b>{era(record.seasons)}</b> · <b>{record.slips}</b> Kupons
      </span>
      <span>
        said <b>{record.said.toFixed(1)}%</b>
      </span>
      <span>
        happened <b>{record.happened.toFixed(1)}%</b>
      </span>
    </p>
  ) : null
  if (view.state === 'lost') {
    const cut = rows.findIndex((r) => 'i' in r && r.i === view.lostAt) + 1
    return (
      <div className={`kp-sheet kp-split${tearing ? ' kp-tearing' : ''}`} id={id}>
        <div className="kp-piece kp-piece-top">
          {line}
          <ul className="kp-legs">{legs(0, cut)}</ul>
        </div>
        <div className="kp-piece kp-piece-rest">
          {cut < rows.length ? <ul className="kp-legs">{legs(cut)}</ul> : null}
          {rec}
        </div>
      </div>
    )
  }
  return (
    <div className={`kp-sheet${tearing ? ' kp-tearing' : ''}`} id={id}>
      <div className="kp-piece kp-piece-top">
        {line}
        <ul className="kp-legs">{legs(0)}</ul>
        {rec}
      </div>
      {view.state === 'waiting' ? (
        <>
          <i className="kp-pad" aria-hidden="true" />
          <i className="kp-pad" aria-hidden="true" />
        </>
      ) : null}
    </div>
  )
}

function StubInner({ view }: { view: KuponView }) {
  const k = view.kupon
  return (
    <>
      <span className="kp-name">
        Kupon<b>{k.target}+</b>
      </span>
      <span className="kp-state">
        {view.state === 'landed' ? (
          <KuponMark state="in" />
        ) : view.state === 'lost' ? (
          <KuponMark state="out" />
        ) : view.state === 'live' ? (
          <KuponMark state="live" />
        ) : null}
      </span>
      <span className="kp-total num">{k.odds.toFixed(2)}</span>
      <span className="kp-chance num">
        {pct(k.chance)}
        <span className="md-pc">%</span>
      </span>
      <KuponRoute view={view} />
    </>
  )
}

const stubLabel = (v: KuponView) =>
  `Kupon ${v.kupon.target}+, ${v.kupon.odds.toFixed(2)}, ours ${pct(v.kupon.chance)}%, ${v.state === 'waiting' ? 'to come' : v.state}, ${v.kupon.legs.length} legs`

function NoKupon({ target }: { target: number }) {
  return (
    <span className="kp-stub kp-stub-none" role="note" aria-label={`No ${target}+ Kupon on this day`}>
      <span className="kp-name">
        Kupon<b>{target}+</b>
      </span>
      <span className="kp-total num kp-none-mark" aria-hidden="true">
        —
      </span>
    </span>
  )
}

interface KuponsProps {
  /** This day's Kupons. */
  kupons: readonly Kupon[]
  views: Map<string, MatchView>
  now: number
  day: string
  record?: readonly KuponReplayRow[]
  timeZone?: string
  point?: Pointing
}

function viewsOfDay(kupons: readonly Kupon[], views: Map<string, MatchView>, now: number) {
  return [...kupons]
    .sort((a, b) => a.target - b.target)
    .map((k) => kuponView(k, now, (id) => views.get(id)?.match.result))
}
const recordOf = (record: KuponsProps['record'], target: number) =>
  record?.find((r) => r.target === target && r.era === 'blind')
const otherTarget = (t: number) => (t === 5 ? 12 : 5)

function None({ day }: { day: string }) {
  return (
    <p className="kp-none" role="status" aria-label={`No Kupon on ${day}`}>
      <span className="kp-name">
        Kupon<b>5+</b>
      </span>
      <span className="num" aria-hidden="true">
        —
      </span>
      <span className="kp-name">
        Kupon<b>12+</b>
      </span>
      <span className="num" aria-hidden="true">
        —
      </span>
    </p>
  )
}

function readOpen(day: string): string | null {
  try {
    return window.sessionStorage.getItem(OPEN_KEY + day)
  } catch {
    return null
  }
}

/** Phones and narrow screens: two stubs under the day strip; one opens its sheet. Open before the first kickoff. */
export function KuponStubs({ kupons, views, now, day, record, timeZone, point }: KuponsProps) {
  const list = viewsOfDay(kupons, views, now)
  // Your own choice for this day wins; otherwise the 5+ sheet is open until a leg kicks off. Decided once as the
  // day opens, so a slip that tears while you look stays open for you to see it.
  const [pick, setPick] = useState<{ day: string; open: number | null }>(() => {
    const saved = readOpen(day)
    const first = list.every((v) => v.state === 'waiting') ? (list[0]?.kupon.target ?? null) : null
    return { day, open: saved ? (saved === 'none' ? null : Number(saved)) : first }
  })
  if (!list.length) return <None day={day} />
  const open = pick.open
  const shown = list.find((v) => v.kupon.target === open) ?? null
  const toggle = (t: number) => {
    const next = open === t ? null : t
    setPick({ day, open: next })
    try {
      window.sessionStorage.setItem(OPEN_KEY + day, next === null ? 'none' : String(next))
    } catch {
      // Not kept: the default comes back next time.
    }
  }
  const other = (v: KuponView) => list.find((x) => x !== v)?.kupon
  return (
    <section className={`kp${shown && shown.state !== 'waiting' ? ' kp-torn' : ''}`} aria-label="Kupon">
      <div className="kp-heads">
        {list.map((v) => (
          <button
            key={v.kupon.target}
            type="button"
            className="kp-stub"
            aria-expanded={v === shown}
            aria-controls={`kp-sheet-${v.kupon.target}`}
            aria-label={stubLabel(v)}
            onClick={() => toggle(v.kupon.target)}
          >
            <StubInner view={v} />
          </button>
        ))}
        {list.length < 2 ? <NoKupon target={otherTarget(list[0].kupon.target)} /> : null}
      </div>
      {shown ? (
        <Sheet
          view={shown}
          other={other(shown)}
          views={views}
          record={recordOf(record, shown.kupon.target)}
          timeZone={timeZone}
          id={`kp-sheet-${shown.kupon.target}`}
          point={point}
        />
      ) : null}
    </section>
  )
}

/** The desktop pane: both slips side by side, whole, above the pointed match. */
export function KuponSlips({ kupons, views, now, day, record, timeZone, point }: KuponsProps) {
  const list = viewsOfDay(kupons, views, now)
  if (!list.length)
    return (
      <section className="kp-desk" aria-label="Kupon">
        <None day={day} />
      </section>
    )
  return (
    <section className="kp-desk" aria-label="Kupon">
      {list.map((v) => (
        <div key={v.kupon.target} className={`kp-slip${v.state !== 'waiting' ? ' kp-torn' : ''}`}>
          <div className="kp-stub" role="heading" aria-level={2} aria-label={stubLabel(v)}>
            <StubInner view={v} />
          </div>
          <Sheet
            view={v}
            other={list.find((x) => x !== v)?.kupon}
            views={views}
            record={recordOf(record, v.kupon.target)}
            timeZone={timeZone}
            id={`kp-desk-${v.kupon.target}`}
            point={point}
          />
        </div>
      ))}
      {list.length < 2 ? (
        <div className="kp-slip">
          <NoKupon target={otherTarget(list[0].kupon.target)} />
        </div>
      ) : null}
    </section>
  )
}
