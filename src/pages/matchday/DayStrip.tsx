import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'

/** One day of the strip, already counted: its matches, its calls and (after the whistle) how many of them landed. */
export interface StripDay {
  /** "2026-12-11" */
  date: string
  /** "Fri" */
  weekday: string
  /** 11 */
  day: number
  /** "Dec" */
  month: string
  /** "December", for screen readers. */
  monthLong: string
  /** Matchday: the day's matches. Results: how many have been played. */
  matches: number
  /** Results: the day's matches, when not all of them have been played yet. */
  of?: number
  solid: number
  why: number
  twist: number
  /** Results only: how many of each landed. */
  solidLanded?: number
  whyLanded?: number
  twistLanded?: number
}

// The scene, in px at scale 1 (the strip draws it larger on wide screens). Every count stands on its own marks.
const H = 34 // the air over the ground: the same on every day and every week
const P = 5.4 // a ball's pitch
const R = 2.15 // a ball's radius
const SOLID_COLS = 5 // a Solid pile stacks in fives, like a tally
const WHY_COLS = 2
const ROWS = 3 // a pile is never taller than this: past it, the figure carries the rest
const LIFT = 5.5 // how far a Why not hangs off the ground
const ARC = 5 // the run of the Why not's arc before its balls
const TW = 13 // the plot twist's mark
const GAP = 4 // after a pile, where the arc starts
const GAP_TW = 6 // before the twist
const DIGIT = 7 // a figure's width at 12.5px, and a slash's
const SLASH = 4.5

const textW = (s: string) => [...s].reduce((w, c) => w + (c === '/' ? SLASH : DIGIT), 0)

/** How many balls a pile shows, and how many of them are filled (landed). Past the cap the fill keeps its share. */
function pileOf(n: number, landed: number | undefined, cap: number) {
  const shown = Math.min(n, cap)
  if (landed === undefined) return { shown, filled: shown }
  if (n <= cap) return { shown, filled: landed }
  const share = Math.round((landed / n) * cap)
  return { shown, filled: Math.max(landed > 0 ? 1 : 0, Math.min(landed < n ? cap - 1 : cap, share)) }
}

function Balls({
  n,
  filled,
  cols,
  x0,
  y0,
  settled,
  delay,
}: {
  n: number
  filled: number
  cols: number
  x0: number
  y0: number
  settled: boolean
  delay: number
}) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const hit = !settled || i < filled
        return (
          <circle
            key={i}
            className={settled ? (hit ? 'md-ball md-ball-hit' : 'md-ball md-ball-said') : 'md-ball'}
            cx={x0 + R + (i % cols) * P}
            cy={y0 - R - Math.floor(i / cols) * P}
            r={hit ? R : R - 0.55}
            style={{ animationDelay: `${delay + i * 14}ms` }}
          />
        )
      })}
    </>
  )
}

/** The plot twist's mark (KindGlyph's walk turning at half time), standing on the ground. */
function Turn({ x, landed, delay }: { x: number; landed: boolean; delay: number }) {
  return (
    <g
      className={landed ? 'md-turn md-turn-hit' : 'md-turn'}
      transform={`translate(${x} ${H - TW}) scale(${TW / 16})`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <circle cx="8" cy="1.9" r="1.15" fill="currentColor" opacity=".55" />
      <polyline
        points="8,1.9 3.3,7.6 12.4,13.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon points="3.3,5.7 5.2,7.6 3.3,9.5 1.4,7.6" fill="currentColor" opacity=".7" />
      <polygon className="md-turn-ft" points="12.4,10.6 15.1,13.3 12.4,16 9.7,13.3" fill="currentColor" />
    </g>
  )
}

/** A day's calls, drawn on its ground: Solids piled, Why nots lofted beside them, the twist standing after. A zero draws nothing. */
function Scene({ d, settled, order }: { d: StripDay; settled: boolean; order: number }) {
  const t0 = 120 + order * 70
  const label = (n: number, landed: number | undefined) => (settled ? `${landed ?? 0}/${n}` : String(n))
  const count = (n: number, landed: number | undefined, x: number, y: number, delay: number, cls = '') => (
    <text className={`md-scene-n num${cls}`} x={x} y={y} style={{ animationDelay: `${delay}ms` }}>
      {settled ? (
        <>
          {landed ?? 0}
          <tspan className="md-scene-of">/{n}</tspan>
        </>
      ) : (
        n
      )}
    </text>
  )
  const parts = []
  let x = 0
  if (d.solid) {
    const { shown, filled } = pileOf(d.solid, d.solidLanded, SOLID_COLS * ROWS)
    const rows = Math.ceil(shown / SOLID_COLS)
    parts.push(
      <g key="solid">
        <Balls n={shown} filled={filled} cols={SOLID_COLS} x0={x} y0={H} settled={settled} delay={t0} />
        {count(d.solid, d.solidLanded, x, H - rows * P - 3.5, t0 + 320)}
      </g>,
    )
    x += Math.max(Math.min(shown, SOLID_COLS) * P, textW(label(d.solid, d.solidLanded))) + (d.why ? GAP : GAP_TW)
  }
  if (d.why) {
    const { shown, filled } = pileOf(d.why, d.whyLanded, WHY_COLS * ROWS)
    const rows = Math.ceil(shown / WHY_COLS)
    const bx = x + ARC
    parts.push(
      <g key="why" className="md-scene-why">
        <path
          className="md-scene-arc"
          d={`M${x} ${H - 0.6} Q${bx - 1.5} ${H - 1.5} ${bx + 0.4} ${H - LIFT - R + 0.6}`}
          style={{ animationDelay: `${t0 + 180}ms` }}
        />
        <Balls n={shown} filled={filled} cols={WHY_COLS} x0={bx} y0={H - LIFT} settled={settled} delay={t0 + 260} />
        {count(d.why, d.whyLanded, bx, H - LIFT - rows * P - 3.5, t0 + 380)}
      </g>,
    )
    x = bx + Math.max(Math.min(shown, WHY_COLS) * P, textW(label(d.why, d.whyLanded))) + GAP_TW
  }
  if (d.twist) {
    parts.push(
      <g key="twist" className="md-day-tw">
        <Turn x={x} landed={settled && (d.twistLanded ?? 0) > 0} delay={t0 + 340} />
        {count(d.twist, d.twistLanded, x, H - TW - 4, t0 + 420)}
      </g>,
    )
    x += Math.max(TW, textW(label(d.twist, d.twistLanded)))
  }
  const w = Math.max(1, d.twist ? x : x - GAP_TW)
  return (
    <svg className="md-scene" viewBox={`0 0 ${w} ${H}`} style={{ ['--w' as string]: w }} aria-hidden="true">
      {parts}
    </svg>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** What a screen reader hears for a day: its full date, whether it is today, its calls, its size. */
function nameOf(d: StripDay, isToday: boolean, settled: boolean): string {
  const kinds: [number, number | undefined, string][] = [
    [d.solid, d.solidLanded, 'Solid'],
    [d.why, d.whyLanded, 'Why not'],
    [d.twist, d.twistLanded, d.twist === 1 || settled ? 'Plot twist' : 'Plot twists'],
  ]
  const calls = kinds
    .filter(([n]) => n > 0)
    .map(([n, landed, name]) => (settled ? `${name} ${landed ?? 0} of ${n} happened` : `${n} ${name}`))
  const size = settled ? (d.of ? `${d.matches} of ${d.of} played` : `${d.matches} played`) : plural(d.matches, 'match', 'matches')
  return `${d.weekday} ${d.day} ${d.monthLong}${isToday ? ', today' : ''}: ${calls.length ? calls.join(', ') : 'No calls'}, ${size}`
}

/** Monday opens a week: the ground breaks there. */
const weekStarts = (d: StripDay, i: number) => i > 0 && d.weekday === 'Mon'

/**
 * The days as one stretch of ground: each day's calls stand on it as marks with their figures on top, the open day's
 * ground is the lamp's line, the weeks break it, and Now stands in today's column. The strip keeps one height
 * whatever the week holds. On phones it scrolls inside itself, the open day always whole on screen.
 */
export function DayStrip({
  days,
  selected,
  today,
  nowAt,
  live,
  settled,
  label,
  onPick,
}: {
  days: readonly StripDay[]
  selected: string
  /** Today's date, when it is in the strip. */
  today: string | null
  /** Where Now is across today, 0 to 1. */
  nowAt: number | null
  /** Now is live here (the Matchday), so it stands on the ground in gold. */
  live: boolean
  settled: boolean
  label: string
  onPick: (date: string) => void
}) {
  const strip = useRef<HTMLDivElement>(null)
  const first = useRef(true)
  const walked = useRef(false)
  // How far in from each edge the strip fades: over the days that are not whole on screen. Their marks and ground
  // fade into the edge; their names don't show at all, so a date is never cut in half.
  const [edges, setEdges] = useState({ l: 0, r: 0 })

  const measure = useCallback(() => {
    const el = strip.current
    if (!el) return
    const cs = getComputedStyle(el)
    const x0 = el.scrollLeft + parseFloat(cs.paddingLeft)
    const x1 = el.scrollLeft + el.clientWidth - parseFloat(cs.paddingRight)
    let l = 0
    let r = 0
    if (el.scrollWidth > el.clientWidth + 1) {
      const tabs = [...el.querySelectorAll<HTMLElement>('[role="tab"]')].map((t) => [t.offsetLeft, t.offsetLeft + t.offsetWidth])
      // The days cut by an edge. When a cut day would show only a sliver, the whole day beside it fades with it,
      // so there is always enough of the strip past the edge to say it goes on.
      const SLIVER = 22
      let first = tabs.findIndex(([a]) => a >= x0 - 2)
      let last = -1
      tabs.forEach(([, b], i) => {
        if (b <= x1 + 2) last = i
      })
      if (first > 0 && tabs[first - 1][1] - el.scrollLeft < SLIVER && first < last) first++
      if (last >= 0 && last < tabs.length - 1 && el.scrollLeft + el.clientWidth - tabs[last + 1][0] < SLIVER && last > first) last--
      if (first > 0) l = tabs[first - 1][1] - el.scrollLeft
      if (last >= 0 && last < tabs.length - 1) r = el.scrollLeft + el.clientWidth - tabs[last + 1][0]
    }
    l = Math.max(0, Math.round(l))
    r = Math.max(0, Math.round(r))
    setEdges((e) => (e.l === l && e.r === r ? e : { l, r }))
  }, [])

  // The open day is always whole on screen: the strip scrolls itself (never the page) to bring it in. On arrival it
  // leads the strip on Matchday (today first) and closes it on Results (the days before it in view).
  const place = useCallback(
    (smooth: boolean) => {
      const el = strip.current
      const tab = el?.querySelector<HTMLElement>('[aria-selected="true"]')
      if (!el || !tab) return
      if (el.scrollWidth > el.clientWidth + 1) {
        const cs = getComputedStyle(el)
        const peek = 28 // a part of the next day, so the strip shows it goes on
        const lo = tab.offsetLeft - parseFloat(cs.paddingLeft) - peek
        const hi = tab.offsetLeft + tab.offsetWidth - el.clientWidth + parseFloat(cs.paddingRight) + peek
        const x = el.scrollLeft
        // On arrival: the open day leads on Matchday (today first); on Results it closes the strip, the days before it.
        const left = first.current ? (settled ? hi : lo + peek) : x > lo + peek ? lo : x < hi - peek ? hi : x
        const to = Math.max(0, Math.min(left, el.scrollWidth - el.clientWidth))
        const still = !smooth || first.current || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        if (Math.abs(to - x) > 1) {
          if (still || !el.scrollTo) el.scrollLeft = to
          else el.scrollTo({ left: to, behavior: 'smooth' })
        }
      }
      measure()
    },
    [settled, measure],
  )

  useLayoutEffect(() => {
    place(true)
    first.current = false
    if (walked.current) {
      walked.current = false
      strip.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true })
    }
  }, [selected, place])

  // The days change size when the fonts arrive or the screen turns: the open day stays whole, the fades follow.
  useLayoutEffect(() => {
    const el = strip.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let seen = false
    // Until you touch the strip, it keeps its arrival place; after, only the open day is kept whole.
    let touched = false
    const touch = () => {
      touched = true
    }
    const watch = new ResizeObserver(() => {
      // The first call is the observer's own start; after it, a change of size.
      if (seen) {
        first.current = !touched
        place(false)
        first.current = false
      }
      seen = true
    })
    watch.observe(el)
    el.querySelectorAll('[role="tab"]').forEach((t) => watch.observe(t))
    el.addEventListener('pointerdown', touch)
    el.addEventListener('wheel', touch, { passive: true })
    el.addEventListener('keydown', touch)
    return () => {
      watch.disconnect()
      el.removeEventListener('pointerdown', touch)
      el.removeEventListener('wheel', touch)
      el.removeEventListener('keydown', touch)
    }
  }, [days, place])

  // A mouse wheel turns the strip while it has somewhere to go, then hands the scroll back to the page.
  useEffect(() => {
    const el = strip.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth + 1) return
      const room = e.deltaY > 0 ? el.scrollWidth - el.clientWidth - el.scrollLeft : el.scrollLeft
      if (room < 1) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  // A tablist: ←/→ walk the days, Home/End jump to the ends; the focus follows the open day.
  const onKey = (e: KeyboardEvent) => {
    const at = days.findIndex((d) => d.date === selected)
    const to =
      e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? days.length - 1 : null
    if (to === null) return
    e.preventDefault()
    const d = days[Math.max(0, Math.min(days.length - 1, to))]
    if (d && d.date !== selected) {
      walked.current = true
      onPick(d.date)
    }
  }

  const style = { ['--fl' as string]: `${edges.l}px`, ['--fr' as string]: `${edges.r}px` } as CSSProperties
  return (
    <div
      ref={strip}
      className={settled ? 'md-days md-days-results' : 'md-days'}
      role="tablist"
      aria-label={label}
      style={style}
      onKeyDown={onKey}
      onScroll={measure}
    >
      {days.map((d, i) => {
        const on = d.date === selected
        const isToday = d.date === today
        const next = days[i + 1]
        const cls = [
          'md-day',
          weekStarts(d, i) ? 'md-day-wk' : '',
          i === 0 || d.weekday === 'Mon' ? 'md-day-wk-in' : '',
          !next || next.weekday === 'Mon' ? 'md-day-wk-out' : '',
          isToday && nowAt !== null ? 'md-day-today' : settled || (today !== null && d.date < today) ? 'md-day-behind' : '',
        ]
        return (
          <button
            key={d.date}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            aria-label={nameOf(d, isToday, settled)}
            className={cls.filter(Boolean).join(' ')}
            style={isToday && nowAt !== null ? ({ ['--at' as string]: nowAt } as CSSProperties) : undefined}
            onClick={() => onPick(d.date)}
          >
            <span className="md-day-air" aria-hidden="true">
              <Scene d={d} settled={settled} order={i} />
              {isToday && live && nowAt !== null ? <i className="md-day-now" /> : null}
            </span>
            <span className="md-day-gr" aria-hidden="true" />
            <span className="md-day-name" aria-hidden="true">
              {isToday ? <i className="md-today" /> : null}
              {d.weekday} <span className="num">{d.day}</span>
              {i === 0 || d.day === 1 ? <span className="md-day-mo"> {d.month}</span> : null}
            </span>
            <span className="md-day-m" aria-hidden="true">
              <span className="num">{d.matches}</span>
              {settled ? (
                d.of ? (
                  <>
                    {' '}
                    of <span className="num">{d.of}</span> played
                  </>
                ) : (
                  ' played'
                )
              ) : d.matches === 1 ? (
                ' match'
              ) : (
                ' matches'
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
