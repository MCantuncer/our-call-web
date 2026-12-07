import { SoccerBall } from '@phosphor-icons/react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Pulse as PulseData, PulsePoint } from '../lib/goalwatch/pulse'
import './Pulse.css'

/**
 * The match's goal watch, drawn. The usual chance lies flat; our chance is the line drawn against it, minute by minute
 * (first half: a goal before half time; second half: before full time; the break is the gap in the paper). Where we
 * see more goal than usual, light pools between the line and the usual; below it, nothing. Goals are upright cuts with
 * the score. An alert is a ring where it fired, with a ⚽ minute tag on top; its goal lands on the line in green, or a
 * cross stays at the whistle.
 */

const H = 238
const TOP = 74
const BOTTOM = 22
const GAP_X = 16
const LO = -12
const HI = 18
const H1 = [0, 47] as const
const H2 = [45, 97] as const

/** Fritsch-Carlson monotone curve through the points, so the line never overshoots a reading it passes. */
function curve(pts: readonly [number, number][]): string {
  const n = pts.length
  if (!n) return ''
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`
  const dx = pts.slice(1).map((p, i) => p[0] - pts[i][0])
  const s = pts.slice(1).map((p, i) => (p[1] - pts[i][1]) / (dx[i] || 1))
  const m = pts.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (s[i - 1] + s[i]) / 2))
  for (let i = 0; i < n - 1; i++) {
    if (s[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
    } else {
      const a = m[i] / s[i]
      const b = m[i + 1] / s[i]
      const h = a * a + b * b
      if (h > 9) {
        const t = 3 / Math.sqrt(h)
        m[i] = t * a * s[i]
        m[i + 1] = t * b * s[i]
      }
    }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = dx[i] / 3
    d += `C${(x0 + h).toFixed(1)},${(y0 + m[i] * h).toFixed(1)} ${(x1 - h).toFixed(1)},${(y1 - m[i + 1] * h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
  }
  return d
}

const wobble = (i: number, seed: number) => Math.sin(i * 12.9898 + seed * 78.233) * 0.5

/** A small pen ring around the goal that landed the newest alert: a little open where the pen started. */
function ringPath(cx: number, cy: number, r: number, seed: number): string {
  let d = ''
  for (let i = 0; i <= 40; i++) {
    const t = (i / 34) * Math.PI * 2 - 0.7
    const rr = r * (1 + 0.06 * wobble(i, seed)) + i * 0.05
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(t) * rr * 1.1).toFixed(1)},${(cy + Math.sin(t) * rr * 0.92).toFixed(1)}`
  }
  return d
}

export function Pulse({ pulse }: { pulse: PulseData }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setW(Math.round(el.getBoundingClientRect().width))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // No alert: the band the tags stand in closes up, leaving room for the goals' scores.
  const top = pulse.alerts.length ? TOP : 28
  const height = pulse.alerts.length ? H : H - 46
  const plotBottom = height - BOTTOM
  const y = (gap: number) => top + ((HI - Math.max(LO, Math.min(HI, gap))) / (HI - LO)) * (plotBottom - top)
  const y0 = y(0)
  const w1 = ((w - GAP_X) * (H1[1] - H1[0])) / (H1[1] - H1[0] + H2[1] - H2[0])
  const x1 = (m: number) => (Math.max(H1[0], Math.min(H1[1], m)) / H1[1]) * w1
  const x2 = (m: number) => w1 + GAP_X + ((Math.max(H2[0], Math.min(H2[1], m)) - H2[0]) / (H2[1] - H2[0])) * (w - w1 - GAP_X)
  const xOf = (m: number, half: 1 | 2) => (half === 1 ? x1(m) : x2(m))

  const { phase } = pulse
  const inSecond = pulse.second.length > 0 || phase === 'final' || phase === 'lost'
  const ended = phase === 'final' || phase === 'lost'
  const endMin = Math.max(pulse.minute, 90)

  const line = (pts: PulsePoint[], h: 1 | 2) => pts.map((p) => [xOf(p.minute, h), y(p.gap)] as [number, number])
  const a = line(pulse.first, 1)
  const b = line(pulse.second, 2)
  const at = (xy: [number, number][], x: number) => {
    for (let i = 0; i < xy.length - 1; i++) {
      const [ax, ay] = xy[i]
      const [bx, by] = xy[i + 1]
      if (x >= ax && x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax || 1)
    }
    return xy.length ? xy[xy.length - 1][1] : y0
  }
  const pool = (xy: [number, number][]) => (xy.length > 1 ? `${curve(xy)}L${xy[xy.length - 1][0]},${y0}L${xy[0][0]},${y0}Z` : '')

  const head = (() => {
    if (ended) return null
    const pts = inSecond ? b : a
    const last = pts[pts.length - 1]
    return last ? { x: last[0], y: last[1], nowX: xOf(pulse.minute, inSecond ? 2 : 1) } : null
  })()
  const nowX = phase === 'ht' ? w1 + GAP_X / 2 : head ? Math.max(head.nowX, head.x) : ended ? xOf(endMin, 2) : 0

  const marks = pulse.alerts.map((t) => {
    const fx = xOf(t.alert.minute, t.half)
    const ex = t.endMinute !== undefined ? xOf(t.endMinute, t.half) : undefined
    const ey = t.alert.outcome === 'landed' && ex !== undefined ? at(t.half === 1 ? a : b, ex) : y0
    return { t, fx, fy: y(t.gap), ex, ey }
  })
  const lastLanded = [...marks].reverse().find((k) => k.t.alert.outcome === 'landed')
  const newest = marks[marks.length - 1]
  const id = `gw-${pulse.id}`
  const paperY = top - 6
  const paperH = plotBottom - top + 12

  return (
    <div ref={box} className={`gw-pulse gw-phase-${phase}`} style={{ height }} aria-hidden="true">
      {w ? (
        <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`}>
          <defs>
            <linearGradient id={`${id}-l`} gradientUnits="userSpaceOnUse" x1="0" y1={y(HI)} x2="0" y2={y0}>
              <stop offset="0" className="gw-l0" />
              <stop offset="1" className="gw-l1" />
            </linearGradient>
            <clipPath id={`${id}-up`}>
              <rect x="0" y="0" width={w} height={y0} />
            </clipPath>
          </defs>

          {/* The paper: each half its own sheet, the break between them. */}
          <rect className="gw-paper" x="0" y={paperY} width={w1} height={paperH} rx="3" />
          <rect className="gw-paper" x={w1 + GAP_X} y={paperY} width={w - w1 - GAP_X} height={paperH} rx="3" />

          {/* An open alert lights its half of the paper, from where it fired. */}
          {marks
            .filter((k) => k.t.alert.outcome === 'open')
            .map((k) => {
              const endX = k.t.half === 1 ? w1 : w
              return (
                <g key={`glow-${k.t.alert.at}`} className="gw-glow">
                  <defs>
                    <radialGradient id={`${id}-glow-${k.t.alert.target}`} gradientUnits="userSpaceOnUse" cx={k.fx} cy={y0} r={Math.max(40, endX - k.fx)}>
                      <stop offset="0" className="gw-glow0" />
                      <stop offset="1" className="gw-glow1" />
                    </radialGradient>
                  </defs>
                  <rect x={k.fx} y={paperY} width={Math.max(0, endX - k.fx)} height={paperH} fill={`url(#${id}-glow-${k.t.alert.target})`} />
                </g>
              )
            })}

          <g className="gw-axis">
            {[15, 30, 45].map((m) => (
              <text key={m} x={x1(m)} y={height - 6} textAnchor="middle">
                {m}
              </text>
            ))}
            {[60, 75, 90].map((m) => (
              <text key={m} x={x2(m)} y={height - 6} textAnchor="middle">
                {m}
              </text>
            ))}
          </g>

          {/* The usual line, lying down: solid behind now, faint ahead of it. */}
          <g className="gw-base">
            <line className="gw-base-past" x1="0" x2={Math.min(nowX, w1)} y1={y0} y2={y0} />
            {nowX > w1 ? <line className="gw-base-past" x1={w1 + GAP_X} x2={nowX} y1={y0} y2={y0} /> : null}
            {nowX < w1 ? <line className="gw-base-ahead" x1={nowX} x2={w1} y1={y0} y2={y0} /> : null}
            <line className="gw-base-ahead" x1={Math.max(nowX, w1 + GAP_X)} x2={w} y1={y0} y2={y0} />
          </g>
          <g className="gw-notch">
            {[15, 30].map((m) => (
              <line key={m} x1={x1(m)} x2={x1(m)} y1={y0} y2={y0 + 5} />
            ))}
            {[60, 75].map((m) => (
              <line key={m} x1={x2(m)} x2={x2(m)} y1={y0} y2={y0 + 5} />
            ))}
          </g>

          {/* Goals: upright cuts through the paper, the score at the top. */}
          <g className="gw-goals">
            {pulse.goals.map((goal, i) => {
              const gx = xOf(goal.minute, goal.half)
              return (
                <g key={i} className="gw-goal">
                  <line x1={gx} x2={gx} y1={top - 6} y2={plotBottom + 2} />
                  <text x={gx} y={top - 10} textAnchor="middle">
                    {goal.score}
                  </text>
                </g>
              )
            })}
          </g>

          {/* Light pools where we see more goal than usual; an alert lights it from where it fired. */}
          <g clipPath={`url(#${id}-up)`} className="gw-pool">
            <path d={pool(a)} fill={`url(#${id}-l)`} />
            <path d={pool(b)} fill={`url(#${id}-l)`} />
          </g>
          {marks
            .filter((k) => k.t.alert.outcome !== 'missed')
            .map((k) => {
              const end = k.t.alert.outcome === 'open' ? (head ? head.x : k.fx) : (k.ex ?? k.fx)
              return (
                <g key={k.t.alert.at} clipPath={`url(#${id}-up)`} className={`gw-pool-lit gw-pool-${k.t.alert.outcome}`}>
                  <clipPath id={`${id}-span-${k.t.alert.target}`}>
                    <rect x={k.fx} y="0" width={Math.max(0, end - k.fx)} height={height} />
                  </clipPath>
                  <path d={pool(k.t.half === 1 ? a : b)} fill={`url(#${id}-l)`} clipPath={`url(#${id}-span-${k.t.alert.target})`} />
                </g>
              )
            })}

          <path className="gw-trace" d={curve(a)} />
          <path className="gw-trace" d={curve(b)} />

          {/* Now: the gold head of the live line. */}
          {phase === 'live' && head ? (
            <g className="gw-now">
              <line className="gw-now-line" x1={nowX} x2={nowX} y1={top - 4} y2={plotBottom + 4} />
              <circle className="gw-head-glow" cx={head.x} cy={head.y} r={10} />
              <circle className="gw-head" cx={head.x} cy={head.y} r={4} />
            </g>
          ) : null}

          {/* Where each alert fired, and how it ended. */}
          {marks.map((k) => (
            <g key={k.t.alert.at} className={`gw-mark gw-mark-${k.t.alert.outcome}`}>
              {k.t.alert.outcome === 'landed' && k.ex !== undefined ? (
                <rect className="gw-span" x={k.fx} y={y0 - 1} width={Math.max(0, k.ex - k.fx)} height="2" />
              ) : null}
              {k === newest ? (
                <path
                  className="gw-pointer"
                  d={`M${k.fx},${k.fy - 6} C${k.fx - 1},${(k.fy - 6 + top - 40) / 2} ${k.fx + 1},${top - 36} ${k.fx + 2},${top - 44}`}
                />
              ) : null}
              <circle className="gw-fire" cx={k.fx} cy={k.fy} r={4.5} />
              {k.t.alert.outcome === 'landed' && k.ex !== undefined ? (
                <>
                  <circle className="gw-landed" cx={k.ex} cy={k.ey} r={5} />
                  {k === lastLanded ? <path className="gw-pen gw-pen-ring" d={ringPath(k.ex, k.ey, 10, 5)} pathLength={1} /> : null}
                </>
              ) : null}
              {k.t.alert.outcome === 'missed' && k.ex !== undefined ? (
                <g className="gw-missed" transform={`translate(${k.ex} ${y0})`}>
                  <path d="M-4.5,-4.5L4.5,4.5M4.5,-4.5L-4.5,4.5" />
                </g>
              ) : null}
            </g>
          ))}

          {phase === 'stalled' && head ? (
            <g className="gw-stall">
              <line x1={head.x} x2={Math.min(w, head.x + 24)} y1={head.y} y2={head.y} />
              <circle cx={head.x} cy={head.y} r={4} />
            </g>
          ) : null}
          {phase === 'ht' ? <circle className="gw-wait" cx={w1 + GAP_X / 2} cy={y0} r={4} /> : null}
          {phase === 'lost' ? <circle className="gw-wait" cx={xOf(pulse.minute, inSecond ? 2 : 1)} cy={y0} r={4} /> : null}
          {phase === 'final' ? <line className="gw-end" x1={xOf(endMin, 2)} x2={xOf(endMin, 2)} y1={y0 - 9} y2={y0 + 9} /> : null}
        </svg>
      ) : null}

      {/* Each alert's minute, on top where it fired. */}
      {w
        ? marks.map((k) => (
            <span key={k.t.alert.at} className="gw-tag" style={{ left: Math.max(0, Math.min(w - 64, k.fx - 10)) }}>
              <SoccerBall size={13} />
              <span className="num">{k.t.alert.minute}′</span>
            </span>
          ))
        : null}
    </div>
  )
}
