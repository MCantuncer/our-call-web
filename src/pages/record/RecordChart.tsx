import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { AXIS_STEP, axisMaxOf, windowOf, type RecordLine } from '../../lib/record'

/** The match that sent you here: its chance on this bet (percent) and how to name it. */
export interface FromMatch {
  band: string
  chance: number
  label: ReactNode
}

const fmt = (v: number) => v.toFixed(1)
const bandLabel = (band: string) => band.replace('-', '–')
const tick = (v: number) => String(+v.toFixed(2))

/** A mark's radius grows with its matches, on one scale for every bet, so a thin range looks thin. */
const radius = (matches: number, k: number) => Math.min(12 * k + 1, (1.6 + Math.sqrt(matches) * 0.13) * Math.max(0.85, k))
const markRadius = (l: RecordLine, k: number) => (l.tooEarly ? Math.max(2.6, Math.min(5, radius(l.matches, k) * 0.8)) : radius(l.matches, k))

// Space around the square: the left axis labels, the axis names above and below.
const L = 34
const R = 8
const T = 26
const B = 28

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * The record as one picture: what we said across, what happened up. The honest line is a line of light with its
 * window on either side; each range is a mark sized by its matches, and a miss hangs off the light on a plumb line.
 * Tap or drag anywhere to read a range; arrow keys step through them.
 */
export function RecordChart({
  lines,
  selected,
  onSelect,
  from,
}: {
  lines: RecordLine[]
  selected: number
  onSelect: (i: number) => void
  from?: FromMatch
}) {
  const id = useId().replace(/:/g, '')
  const stage = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLDivElement>(null)
  const tally = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(358)
  const [holes, setHoles] = useState<Box[]>([])
  const [pointing, setPointing] = useState(false)

  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const measure = () => setWidth(Math.max(240, Math.round(el.clientWidth)))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const M = axisMaxOf(lines)
  const P = width - L - R
  const H = T + P + B
  const k = P / 326
  const X = (v: number) => L + (Math.min(v, M) / M) * P
  const Y = (v: number) => T + P - (Math.min(Math.max(v, 0), M) / M) * P
  const sel = lines[Math.max(0, Math.min(lines.length - 1, selected))]
  const judged = lines.filter((l) => !l.tooEarly)
  const within = judged.filter((l) => l.within).length
  const fromHere = from && sel && sel.band === from.band ? from : undefined

  // The crosshair and the plumb lines pass behind the words: cut holes where the readout and the tally sit.
  useLayoutEffect(() => {
    const boxes = [readout.current, tally.current]
      .filter((e): e is HTMLDivElement => Boolean(e))
      .map((e) => ({ x: e.offsetLeft - 8, y: e.offsetTop - 6, w: e.offsetWidth + 16, h: e.offsetHeight + 12 }))
    setHoles((prev) => (JSON.stringify(prev) === JSON.stringify(boxes) ? prev : boxes))
  }, [width, selected, lines, from])

  // The window around the honest line: 3 points, narrowing toward 0 for small chances.
  const N = 48
  const up: string[] = []
  const down: string[] = []
  for (let j = 0; j <= N; j++) {
    const v = (M * j) / N
    const w = windowOf(v)
    up.push(`${X(v).toFixed(1)},${Y(v + w).toFixed(1)}`)
    down.push(`${X(v).toFixed(1)},${Y(v - w).toFixed(1)}`)
  }
  const ticks: number[] = []
  for (let v = AXIS_STEP[M]; v < M - 1e-9; v += AXIS_STEP[M]) ticks.push(v)

  // The one pen mark: from the tally to the window's lower edge, where it is clear of marks and plumbs.
  let best = 0.7
  let bestD = -1
  for (let t = 0.5; t <= 0.84; t += 0.02) {
    const ex = X(M * t)
    const ey = Y(M * t - windowOf(M * t))
    const d = Math.min(
      ...lines.map((l) => Math.hypot(X(l.said) - ex, Y(l.happened) - ey) - radius(l.matches, k)),
      ...lines.map((l) => {
        const lo = Math.min(Y(l.said), Y(l.happened))
        const hi = Math.max(Y(l.said), Y(l.happened))
        return Math.hypot(X(l.said) - ex, ey < lo ? lo - ey : ey > hi ? ey - hi : 0)
      }),
    )
    if (d > bestD + 2) {
      bestD = d
      best = t
    }
  }
  const tx = X(M * best)
  const ty = Y(M * best - windowOf(M * best)) + 3
  const sx = X(M) - 128 * Math.min(1, k * 1.05)
  const sy = Y(M * 0.13) - 44
  const cx = (sx + tx) / 2 + 20
  const cy = (sy + ty) / 2 + 16
  const ang = Math.atan2(ty - cy, tx - cx)
  const head = (a: number) => `${(tx + Math.cos(a) * 8).toFixed(1)},${(ty + Math.sin(a) * 8).toFixed(1)}`
  const pen = `M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)} M${head(ang + 2.6)} L${tx.toFixed(1)},${ty.toFixed(1)} L${head(ang - 2.6)}`

  const pickAt = (e: PointerEvent<HTMLDivElement>) => {
    const svg = e.currentTarget.querySelector('svg')
    if (!svg || !lines.length) return
    const rect = svg.getBoundingClientRect()
    const v = (((e.clientX - rect.left) * (width / rect.width) - L) / P) * M
    let near = 0
    lines.forEach((l, i) => {
      if (Math.abs(l.said - v) < Math.abs(lines[near].said - v)) near = i
    })
    if (near !== selected) onSelect(near)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onSelect(Math.min(lines.length - 1, selected + 1))
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onSelect(Math.max(0, selected - 1))
    else return
    e.preventDefault()
  }

  const beam = { x1: X(0), y1: Y(0), x2: X(M), y2: Y(M) }
  const len = (Math.SQRT2 * P).toFixed(1)
  const sx0 = sel ? X(sel.said) : 0
  const sy0 = sel ? Y(sel.happened) : 0

  return (
    <div
      ref={stage}
      className="rc-stage"
      tabIndex={0}
      role="group"
      aria-label="Said against happened for every range of our chance. Arrow keys move between ranges."
      onKeyDown={onKey}
      onPointerDown={(e) => {
        pickAt(e)
        setPointing(true)
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType === 'mouse') pickAt(e)
      }}
      onPointerUp={() => setPointing(false)}
      onPointerLeave={() => setPointing(false)}
    >
      <svg viewBox={`0 0 ${width} ${H}`} height={H} aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-corr`} gradientUnits="userSpaceOnUse" x1={X(0)} y1={Y(0)} x2={X(M)} y2={Y(M)}>
            <stop offset="0" className="rc-corr-lo" />
            <stop offset="1" className="rc-corr-hi" />
          </linearGradient>
          <radialGradient id={`${id}-halo`}>
            <stop offset="0" className="rc-halo-in" />
            <stop offset="1" className="rc-halo-out" />
          </radialGradient>
          <radialGradient id={`${id}-source`}>
            <stop offset="0" className="rc-source-in" />
            <stop offset="1" className="rc-halo-out" />
          </radialGradient>
          <filter id={`${id}-soft`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <filter id={`${id}-wide`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <clipPath id={`${id}-plot`}>
            <rect x={L} y={T} width={P} height={P} rx="4" />
          </clipPath>
          <mask id={`${id}-words`} maskUnits="userSpaceOnUse">
            <rect x="0" y="0" width={width} height={H} fill="#fff" />
            {holes.map((b, i) => (
              <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx="8" fill="#000" />
            ))}
          </mask>
        </defs>

        <rect className="rc-floor" x={L} y={T} width={P} height={P} rx="4" />
        {ticks.map((v) => (
          <g key={v}>
            <text x={X(v)} y={T + P + 18} textAnchor="middle">
              {tick(v)}
            </text>
            <text x={L - 8} y={Y(v) + 4} textAnchor="end">
              {tick(v)}
            </text>
          </g>
        ))}
        <text x={L - 8} y={T + P + 18} textAnchor="end">
          0
        </text>
        <text className="rc-axis-name" x={X(M)} y={T + P + 19} textAnchor="end">
          said
        </text>
        <text className="rc-axis-name" x={L} y={T - 10}>
          happened
        </text>

        <g clipPath={`url(#${id}-plot)`}>
          <line className="rc-haze rc-fade" {...beam} strokeWidth={44 * k} filter={`url(#${id}-wide)`} />
          <polygon className="rc-fade" fill={`url(#${id}-corr)`} points={`${up.join(' ')} ${[...down].reverse().join(' ')}`} />
          <polyline className="rc-edge rc-fade" points={up.join(' ')} />
          <polyline className="rc-edge rc-fade" points={down.join(' ')} />
          <circle className="rc-fade" cx={X(M)} cy={Y(M)} r={P * 0.42} fill={`url(#${id}-source)`} />
          <line className="rc-beam-glow rc-draw" style={{ '--len': len } as CSSProperties} {...beam} filter={`url(#${id}-soft)`} />
          <line className="rc-beam rc-draw" style={{ '--len': len } as CSSProperties} {...beam} />
        </g>

        {sel ? (
          <>
            <g mask={`url(#${id}-words)`}>
              <line className="rc-cross" x1={sx0} y1={T + P} x2={sx0} y2={sy0} />
              <line className="rc-cross" x1={L} y1={sy0} x2={sx0} y2={sy0} />
            </g>
            <line className="rc-foot" x1={sx0} y1={T + P} x2={sx0} y2={T + P + 5} />
            <line className="rc-foot" x1={L - 5} y1={sy0} x2={L} y2={sy0} />
          </>
        ) : null}
        {from ? <rect className="rc-gold-tick" x={X(from.chance) - 1.25} y={T + P - 2} width="2.5" height="10" rx="1" /> : null}

        <g>
          {lines
            .filter((l) => l.within)
            .map((l) => (
              <circle key={l.band} className="rc-fade" cx={X(l.said)} cy={Y(l.happened)} r={radius(l.matches, k) * 2.3 + 4} fill={`url(#${id}-halo)`} />
            ))}
        </g>
        <g mask={`url(#${id}-words)`}>
          {lines.map((l) => {
            const x = X(l.said)
            const y = Y(l.happened)
            const y0 = Y(l.said)
            const r = markRadius(l, k)
            return Math.abs(y - y0) > r + 1 ? (
              <line
                key={l.band}
                className={l.tooEarly ? 'rc-plumb rc-plumb-early rc-fade' : 'rc-plumb rc-fade'}
                x1={x}
                y1={y0}
                x2={x}
                y2={y + (y > y0 ? -r : r)}
              />
            ) : null
          })}
        </g>
        <g className={pointing ? 'rc-marks rc-marks-pointing' : 'rc-marks'}>
          {lines.map((l, i) => (
            <circle
              key={l.band}
              className={[l.tooEarly ? 'rc-ring' : 'rc-dot', 'rc-pop', i === selected ? 'rc-sel' : ''].filter(Boolean).join(' ')}
              style={{ animationDelay: `${280 + i * 34}ms` }}
              cx={X(l.said)}
              cy={Y(l.happened)}
              r={markRadius(l, k)}
            />
          ))}
        </g>
        {judged.length ? <path className="rc-pen" d={pen} /> : null}
      </svg>

      {sel ? (
        <div ref={readout} className="rc-readout" style={{ left: L + 14, top: T + 12 }} aria-live="polite">
          <div className="rc-ro-band">
            <b className="num">{bandLabel(sel.band)}</b>
            <span className="num">{sel.matches.toLocaleString('en-US')} matches</span>
            {sel.tooEarly ? <em>too early</em> : null}
          </div>
          {fromHere ? (
            <div className="rc-ro-you">
              <i aria-hidden="true" />
              {fromHere.label}
              <span className="num">
                {fromHere.chance}
                <small>%</small>
              </span>
            </div>
          ) : null}
          <div className="rc-ro-grid">
            <span>said</span>
            <span className="num rc-ro-said">
              {fmt(sel.said)}
              <small>%</small>
            </span>
            <span>happened</span>
            <span className="num">
              {fmt(sel.happened)}
              <small>%</small>
            </span>
          </div>
        </div>
      ) : null}
      <div ref={tally} className="rc-tally" style={{ right: R + 12, top: Y(M * 0.13) - 40 }}>
        {judged.length ? (
          <>
            <div className="num">
              {within}
              <small>/{judged.length}</small>
            </div>
            <div>ranges on the mark</div>
          </>
        ) : (
          <div>too early</div>
        )}
      </div>
    </div>
  )
}
