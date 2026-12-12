import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { BetName } from '../../components/BetName'
import { Crest } from '../../components/Crest'
import { HowItWent } from '../../components/HowItWent'
import { LossLine } from '../../components/LossLine'
import { betWords } from '../../lib/betWords'
import { backs } from '../../lib/bets'
import type { KuponReplayRow, Match } from '../../lib/football'
import {
  kickoffOf,
  kuponView,
  isStrong,
  railOf,
  standing,
  targetId,
  targetsOf,
  KUPON_TARGETS,
  type DroppedLeg,
  type Kupon,
  type KuponLeg,
  type KuponView,
  type LegState,
  type Rail,
} from '../../lib/kupons'
import { lossLine, minutesOf } from '../../lib/lossLine'
import { clockOf } from '../../lib/matchday'
import { useNotation } from '../../lib/notation'
import { matchHref } from '../../lib/route'
import type { MatchView } from '../../lib/views'
import './Kupon.css'

/**
 * The day's Kupons as sums. Closed, a Kupon is one line: its mark, its total, the prices that make it and our
 * chance. Open, it is the sum written out: each leg's bet, price and chance, a rule under both number columns, then
 * the two products. Phones start with both closed; the desktop pane shows both open.
 */

const pct = (x: number) => Math.round(x * 100)
const WIDE = '(min-width: 1280px)'
const OPEN_KEY = 'kp-open-'
/** Kupons that have already arrived on this page: each one arrives once, and a re-render or reopening never replays it. */
const arrived = new Set<string>()
function useArrival(id: string): boolean {
  const [first] = useState(() => !arrived.has(id))
  useEffect(() => {
    arrived.add(id)
  }, [id])
  return first
}
const STATE_WORD: Record<LegState, string> = {
  wait: 'to come',
  live: 'in play',
  in: 'landed',
  out: 'lost',
}

/** Pointing links between a Kupon and the board: the leg and its row light together. */
export interface Pointing {
  /** The match lit now, from either side. */
  lit: string | null
  onLight: (match: string | null) => void
  /** Wide screens: show the leg's match in the pane. */
  onPick?: (match: string) => void
}

/** A leg's mark: nothing to come, a gold dot live, a green dot landed, the one coral cross lost. */
export function KuponMark({ state }: { state: LegState | 'waiting' | 'live' | 'landed' | 'lost' }) {
  if (state === 'in' || state === 'landed') return <i className="kp-mk kp-mk-in" aria-hidden="true" />
  if (state === 'live') return <i className="kp-mk kp-mk-live" aria-hidden="true" />
  if (state === 'out' || state === 'lost')
    return (
      <svg className="kp-mk kp-mk-out" viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2 2l8 8M10 2l-8 8" />
      </svg>
    )
  return null
}

/** The Kupon's chance: before kickoff what we said; in play what still stands beside what we said; settled, what we said. */
function Chance({ view }: { view: KuponView }) {
  const k = view.kupon
  const now = standing(view)
  // One soft pool of lantern light behind the figure, as strong as the chance still standing: out where it broke.
  const glow = {
    '--c': Math.sqrt(view.state === 'waiting' ? k.chance : now).toFixed(3),
  } as CSSProperties
  const big = (x: number) => (
    <span className="kp-big num kp-light" style={glow}>
      {pct(x)}
      <span className="md-pc">%</span>
    </span>
  )
  if (view.state === 'waiting') return <span className="kp-pc">{big(k.chance)}</span>
  if (view.state === 'live')
    return (
      <span className="kp-pc">
        {big(now)}
        <small>
          said <span className="num">{pct(k.chance)}%</span>
        </small>
      </span>
    )
  return (
    <span className="kp-pc">
      <small>said</small>
      {big(k.chance)}
    </span>
  )
}

/** A 3.6+ slip on one of its surest days: a word in gold beside its name. */
function Strong() {
  return <b className="kp-strong">Strong day</b>
}

const toCome = (view: KuponView) => view.legs.filter((l) => l.state === 'wait').length

const sumLabel = (v: KuponView) => {
  const k = v.kupon
  const chance = v.state === 'live' ? `ours now ${pct(standing(v))}%, said ${pct(k.chance)}%` : `ours ${pct(k.chance)}%`
  return `Kupon ${k.target}+${isStrong(k) ? ', strong day' : ''}, ${v.state === 'waiting' ? 'to come' : v.state}, ${k.odds.toFixed(2)}, ${chance}, ${k.legs.length} legs`
}

/** A closed Kupon: one line, its sum. */
function SumLine({ view, timeZone, onOpen }: { view: KuponView; timeZone?: string; onOpen: () => void }) {
  const arrive = useArrival(`line-${view.kupon.day}-${view.kupon.target}`)
  const k = view.kupon
  const left = toCome(view)
  const note =
    view.state === 'waiting' ? (
      <>
        locks <b className="num">{clockOf(view.locks, timeZone)}</b>
      </>
    ) : view.state === 'live' && left ? (
      <>
        <span className="num">{left}</span> to come
      </>
    ) : null
  return (
    <button
      type="button"
      id={`kp-tg-${targetId(k.target)}`}
      className={`kp-line kp-${view.state}${arrive ? ' kp-arrive' : ''}`}
      aria-expanded="false"
      aria-controls={`kp-sheet-${targetId(k.target)}`}
      aria-label={sumLabel(view)}
      onClick={onOpen}
    >
      <span className="kp-line-mk">
        <KuponMark state={view.state} />
      </span>
      <span className="kp-total num">{k.odds.toFixed(2)}</span>
      <span className="kp-line-mid">
        <span className="kp-name">
          Kupon <span className="num">{k.target}+</span>
          {isStrong(k) ? <Strong /> : null}
          {note ? <span className="kp-note">{note}</span> : null}
        </span>
        <span className="kp-formula num">
          {k.legs.map((l, i) => (
            <span key={`${l.match}-${l.key}`}>
              {i ? <i>×</i> : null}
              {l.odds.toFixed(2)}
            </span>
          ))}
        </span>
      </span>
      <Chance view={view} />
    </button>
  )
}

function Leg({
  leg,
  state,
  i,
  rail,
  others,
  views,
  timeZone,
  point,
  open,
  onToggle,
}: {
  leg: KuponLeg
  state: LegState
  /** Its place in the Kupon, for the arrival stagger. */
  i: number
  rail: { above: Rail; below: Rail; dead: boolean }
  others: readonly Kupon[]
  views: Map<string, MatchView>
  timeZone?: string
  point?: Pointing
  /** A played leg's 0-90′ strip is open under it. */
  open: boolean
  onToggle: (match: string) => void
}) {
  const { codes } = useNotation()
  const view = views.get(leg.match)
  // The leg carries its clubs and bet, so it reads right even once its match has left the file.
  const result = leg.result ?? view?.match.result
  const match: Match = {
    ...(view?.match ?? (leg as unknown as Match)),
    ...(result ? { result } : {}),
  }
  // A played leg opens its strip in place; one still to play (or still on) opens its match.
  const played = Boolean(result) && (state === 'in' || state === 'out')
  const stripId = `kp-hw-${leg.match}-${leg.key}`
  const loss = state === 'out' && !rail.dead && result ? lossLine(leg.kind, match) : null
  const shared = others.filter((o) => o.legs.some((l) => l.match === leg.match && l.key === leg.key)).map((o) => `${o.target}+`)
  const score = result ? `${result.ft[0]}–${result.ft[1]}` : null
  const ko = clockOf(kickoffOf(leg), timeZone)
  // After the break a played leg still says how its own call went; one still to play is muted, with no mark.
  const quiet = rail.dead && !played
  const word = rail.dead ? (played ? `${STATE_WORD[state]} after the Kupon was lost` : 'after the Kupon was lost') : STATE_WORD[state]
  const label = `${betWords(leg.kind, match, codes)}, ${leg.home.short} v ${leg.away.short} ${ko}, iddaa ${leg.odds.toFixed(2)}, ours ${pct(leg.ours)}%, ${word}${score ? `, ${score}` : ''}${shared.length ? `, also in Kupon ${shared.join(' and ')}` : ''}`
  // The rail stops short of a mark; a leg still to come has none, so the rail runs straight past it.
  const marked = !quiet && state !== 'wait'
  const mark = marked ? <KuponMark state={state} /> : null
  const inner = (
    <>
      <span className="kp-leg-mk">{mark}</span>
      <span className="kp-meta">
        {state === 'live' && !quiet ? <b className="kp-live">Live</b> : <b className={score ? undefined : 'num'}>{score ? 'FT' : ko}</b>}
        <Crest club={leg.home} size={16} />
        <span className="kp-club">{leg.home.short}</span>
        {score ? <span className="kp-sc num">{score}</span> : <span aria-hidden="true">–</span>}
        <Crest club={leg.away} size={16} />
        <span className="kp-club">{leg.away.short}</span>
      </span>
      <span className="kp-bet">
        <BetName kind={leg.kind} match={match} />
      </span>
      <span className="kp-odds num">{leg.odds.toFixed(2)}</span>
      <span className="kp-ours num">
        {pct(leg.ours)}
        <span className="md-pc">%</span>
      </span>
    </>
  )
  const light = {
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType === 'mouse') point?.onLight(leg.match)
    },
    onPointerLeave: () => point?.onLight(null),
    onFocus: () => point?.onLight(leg.match),
    onBlur: () => point?.onLight(null),
  }
  const cls = `kp-row${point?.lit === leg.match ? ' kp-lit' : ''}`
  return (
    <li
      className={`kp-leg kp-leg-${state}${quiet ? ' kp-dead' : ''}${mark ? ' kp-has-mk' : ''} kp-a-${rail.above} kp-b-${rail.below}`}
      style={{ '--i': i } as CSSProperties}
    >
      {played ? (
        <button
          type="button"
          className={cls}
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? stripId : undefined}
          onClick={() => onToggle(leg.match)}
          {...light}
        >
          {inner}
        </button>
      ) : (
        <a
          className={cls}
          href={matchHref(leg.match)}
          aria-label={label}
          onClick={(e) => {
            // Wide screens: the leg's match opens in the pane beside its row; elsewhere the link opens the match.
            if (point?.onPick && window.matchMedia?.(WIDE).matches) {
              e.preventDefault()
              point.onPick(leg.match)
            }
          }}
          {...light}
        >
          {inner}
        </a>
      )}
      {loss ? <LossLine line={loss} match={match} className="kp-loss" /> : null}
      {played && open ? (
        // Inside a Kupon the strip is neutral: the leg's mark already says how it ended.
        <div className="kp-strip">
          <HowItWent match={match} id={stripId} ours={backs(leg.kind)} minutes={minutesOf(leg.kind)} />
        </div>
      ) : null}
    </li>
  )
}

/** A leg an earlier run had on this Kupon: kept, quiet, outside the sum. */
function Dropped({ dropped, views, timeZone }: { dropped: DroppedLeg; views: Map<string, MatchView>; timeZone?: string }) {
  const { codes } = useNotation()
  const { leg, at } = dropped
  const match = views.get(leg.match)?.match ?? (leg as unknown as Match)
  const run = clockOf(Date.parse(at), timeZone)
  const ko = clockOf(kickoffOf(leg), timeZone)
  return (
    <div
      className="kp-drop-row"
      role="group"
      aria-label={`Dropped at the ${run} run: ${betWords(leg.kind, match, codes)}, ${leg.home.short} v ${leg.away.short} ${ko}, ${leg.odds.toFixed(2)}, ours ${pct(leg.ours)}%`}
    >
      <span className="kp-drop-meta">
        dropped <b className="num">{run}</b> · <span className="num">{ko}</span> {leg.home.short} – {leg.away.short}
      </span>
      <span className="kp-drop-bet">
        <BetName kind={leg.kind} match={match} />
      </span>
      <span className="kp-drop-odds num">{leg.odds.toFixed(2)}</span>
      <span className="kp-drop-ours num">
        {pct(leg.ours)}
        <span className="md-pc">%</span>
      </span>
    </div>
  )
}

function DroppedLegs({
  list,
  id,
  views,
  timeZone,
}: {
  list: readonly DroppedLeg[]
  id: string
  views: Map<string, MatchView>
  timeZone?: string
}) {
  const [open, setOpen] = useState(false)
  if (!list.length) return null
  const rows = list.map((d) => <Dropped key={`${d.leg.match}-${d.leg.key}-${d.at}`} dropped={d} views={views} timeZone={timeZone} />)
  if (list.length === 1) return <div className="kp-drop">{rows}</div>
  return (
    <div className={`kp-drop${open ? ' kp-drop-open' : ''}`}>
      <button type="button" className="kp-fold" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        <span>
          <span className="num">{list.length}</span> dropped
        </span>
        <span className="kp-fold-odds num" aria-hidden="true">
          {list.map((d) => (
            <span key={`${d.leg.match}-${d.leg.key}-${d.at}`}>{d.leg.odds.toFixed(2)}</span>
          ))}
        </span>
        <Caret />
      </button>
      {open ? <div id={id}>{rows}</div> : null}
    </div>
  )
}

function Caret() {
  return (
    <svg className="kp-caret" viewBox="0 0 256 256" aria-hidden="true">
      <path d="M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z" />
    </svg>
  )
}

const era = (s: string) => `${s.slice(0, 4)}–${s.slice(-2)}`

interface SheetProps {
  view: KuponView
  /** The day's other Kupons: a leg on more than one says so. */
  others: readonly Kupon[]
  views: Map<string, MatchView>
  record?: KuponReplayRow
  timeZone?: string
  id: string
  point?: Pointing
  /** Phones: the head folds the Kupon back to its sum line. The pane has no fold. */
  onClose?: () => void
}

/** An open Kupon: the sum written out. */
function Sheet({ view, others, views, record, timeZone, id, point, onClose }: SheetProps) {
  const k = view.kupon
  const arrive = useArrival(`${id}-${k.day}`)
  // The leg that lost it shows how it went as the Kupon opens; a tap on any played leg opens or closes its own.
  const lostMatch = view.lostAt >= 0 ? view.legs[view.lostAt].leg.match : null
  const [opened, setOpened] = useState<Set<string>>(() => new Set(lostMatch ? [lostMatch] : []))
  // A Kupon that loses while the page is open opens the leg that lost it too.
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
  const rail = railOf(view)
  const left = view.state === 'live' ? toCome(view) : 0
  const head = (
    <>
      <span className="kp-name">
        Kupon <span className="num">{k.target}+</span>
        {isStrong(k) ? <Strong /> : null}
      </span>{' '}
      <span className="kp-when">
        made <b className="num">{clockOf(Date.parse(k.at), timeZone)}</b> · {view.state === 'waiting' ? 'locks' : 'locked'}{' '}
        <b className="num">{clockOf(view.locks, timeZone)}</b>
      </span>
    </>
  )
  return (
    <section
      className={`kp-card kp-sheet kp-${view.state}${arrive ? ' kp-arrive' : ''}`}
      style={{ '--n': view.legs.length } as CSSProperties}
      aria-label={`Kupon ${k.target}+`}
    >
      {onClose ? (
        <button type="button" id={`kp-tg-${targetId(k.target)}`} className="kp-head" aria-expanded="true" aria-controls={id} onClick={onClose}>
          {head}
          <Caret />
        </button>
      ) : (
        <h2 className="kp-head">{head}</h2>
      )}
      <div id={id}>
        <ol className="kp-legs">
          {view.legs.map(({ leg, state }, i) => (
            <Leg
              key={`${leg.match}-${leg.key}`}
              leg={leg}
              state={state}
              i={i}
              rail={rail.legs[i]}
              others={others}
              views={views}
              timeZone={timeZone}
              point={point}
              open={opened.has(leg.match)}
              onToggle={onToggle}
            />
          ))}
        </ol>
        <div className={`kp-sum kp-a-${rail.end}`}>
          <i className="kp-rule" aria-hidden="true" />
          {left ? (
            <span className="kp-left">
              <span className="num">{left}</span> to come
            </span>
          ) : null}
          <span className="kp-total num">{k.odds.toFixed(2)}</span>
          <Chance view={view} />
        </div>
        <DroppedLegs list={k.dropped ?? []} id={`${id}-dropped`} views={views} timeZone={timeZone} />
        {record ? (
          <p className="kp-rec">
            <span>
              <span className="num">{era(record.seasons)}</span> · <b className="num">{record.slips}</b> Kupons
            </span>
            <span className="kp-rec-r">
              <span>
                said <b className="num">{record.said.toFixed(1)}%</b>
              </span>
              <span>
                happened <b className="num">{record.happened.toFixed(1)}%</b>
              </span>
            </span>
          </p>
        ) : null}
      </div>
    </section>
  )
}

function NoKupon({ target }: { target: number }) {
  return (
    <p className="kp-card kp-line kp-line-none" role="note" aria-label={`No ${target}+ Kupon on this day`}>
      <span className="kp-line-mk" />
      <span className="kp-total num" aria-hidden="true">
        —
      </span>
      <span className="kp-line-mid">
        <span className="kp-name">
          Kupon <span className="num">{target}+</span>
        </span>
      </span>
    </p>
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
  return [...kupons].sort((a, b) => a.target - b.target).map((k) => kuponView(k, now, (id) => views.get(id)?.match.result))
}
const recordOf = (record: KuponsProps['record'], target: number) => record?.find((r) => r.target === target && r.era === 'blind')
/** The day's slots with no Kupon: each says so in its place. */
const missing = (list: readonly KuponView[]) => targetsOf(list.map((v) => v.kupon)).filter((t) => !list.some((v) => v.kupon.target === t))

function None({ day }: { day: string }) {
  return (
    <div className="kp-none" role="status" aria-label={`No Kupon on ${day}`}>
      {KUPON_TARGETS.map((t) => (
        <NoKupon key={t} target={t} />
      ))}
    </div>
  )
}

function readOpen(day: string): number | null {
  try {
    const saved = window.sessionStorage.getItem(OPEN_KEY + day)
    return saved && saved !== 'none' ? Number(saved) : null
  } catch {
    return null
  }
}

/** Phones and the middle widths: the day's Kupons as sum lines under the day strip; a tap opens one in place. */
export function KuponStubs({ kupons, views, now, day, record, timeZone, point }: KuponsProps) {
  const list = viewsOfDay(kupons, views, now)
  // Both start closed, so the board is on the first screen; your own choice for the day is kept.
  const [open, setOpen] = useState<number | null>(() => readOpen(day))
  // Opening or folding swaps the control under your finger: keep focus on it.
  const focusTo = useRef<number | null>(null)
  useEffect(() => {
    if (focusTo.current === null) return
    document.getElementById(`kp-tg-${targetId(focusTo.current)}`)?.focus()
    focusTo.current = null
  })
  if (!list.length) return <None day={day} />
  const toggle = (t: number) => {
    const next = open === t ? null : t
    setOpen(next)
    focusTo.current = t
    try {
      window.sessionStorage.setItem(OPEN_KEY + day, next === null ? 'none' : String(next))
    } catch {
      // Not kept: the default comes back next time.
    }
  }
  return (
    <section className="kp" aria-label="Kupon">
      {list.map((v) =>
        v.kupon.target === open ? (
          <Sheet
            key={v.kupon.target}
            view={v}
            others={list.filter((x) => x !== v).map((x) => x.kupon)}
            views={views}
            record={recordOf(record, v.kupon.target)}
            timeZone={timeZone}
            id={`kp-sheet-${targetId(v.kupon.target)}`}
            point={point}
            onClose={() => toggle(v.kupon.target)}
          />
        ) : (
          <div key={v.kupon.target} className="kp-card">
            <SumLine view={v} timeZone={timeZone} onOpen={() => toggle(v.kupon.target)} />
          </div>
        ),
      )}
      {missing(list).map((t) => (
        <NoKupon key={t} target={t} />
      ))}
    </section>
  )
}

/** The desktop pane: every Kupon open and whole, above the pointed match. */
export function KuponSlips({ kupons, views, now, day, record, timeZone, point }: KuponsProps) {
  const list = viewsOfDay(kupons, views, now)
  return (
    <section className="kp-desk" aria-label="Kupon">
      {list.length ? (
        <>
          {list.map((v) => (
            <Sheet
              key={v.kupon.target}
              view={v}
              others={list.filter((x) => x !== v).map((x) => x.kupon)}
              views={views}
              record={recordOf(record, v.kupon.target)}
              timeZone={timeZone}
              id={`kp-desk-${targetId(v.kupon.target)}`}
              point={point}
            />
          ))}
          {missing(list).map((t) => (
        <NoKupon key={t} target={t} />
      ))}
        </>
      ) : (
        <None day={day} />
      )}
    </section>
  )
}
