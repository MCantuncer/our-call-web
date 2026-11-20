import { regionOf, sideOfCode, type BetKind } from '../lib/bets'
import { GRID_SIZE } from '../lib/football'

/**
 * The bet's glyph: its own slice of the match's lantern (the score grid turned 45°, 0–0 at the top, home goals
 * down-left, visitor goals down-right). Cells in the bet glow by our chance; the rest stay dim.
 * Half bets show a small 3×3 lantern with a tick under the half; HT/FT walks the match down the lantern.
 */
/** How a played HT/FT went: `half` the half-time side came true but not the full time, `none` not even that. */
export type WalkState = 'landed' | 'half' | 'none'

export function BetGlyph({ kind, grid, size = 24, walk }: { kind: BetKind; grid: number[][]; size?: number; walk?: WalkState }) {
  const region = regionOf(kind)
  if (region) {
    const s = size / 10
    const cx = size / 2
    const k = 0.86
    const max = Math.max(...grid.flat(), 1e-9)
    const cells = []
    for (let h = 0; h < GRID_SIZE; h++) {
      for (let a = 0; a < GRID_SIZE; a++) {
        const x = cx + (a - h) * s
        const y = (h + a + 1) * s
        const alpha = region(h, a) ? 0.55 + 0.42 * Math.sqrt((grid[h]?.[a] ?? 0) / max) : 0.12
        cells.push(
          <polygon
            key={`${h}-${a}`}
            points={`${x},${y - k * s} ${x + k * s},${y} ${x},${y + k * s} ${x - k * s},${y}`}
            style={{ fill: `rgb(var(--lantern) / ${alpha.toFixed(3)})` }}
          />,
        )
      }
    }
    return (
      <svg className="bet-glyph" width={size} height={size} viewBox={`-1 -2 ${size + 2} ${size + 3}`} aria-hidden="true">
        {cells}
      </svg>
    )
  }

  if (kind.group === 'firstHalf' || kind.group === 'secondHalf') {
    const s = size / 7
    const cx = size / 2
    const k = 0.86
    const cells = []
    for (let h = 0; h < 3; h++) {
      for (let a = 0; a < 3; a++) {
        const x = cx + (a - h) * s
        const y = (h + a + 1) * s
        const inside = kind.side === 0 ? h > a : kind.side === 1 ? h === a : h < a
        cells.push(
          <polygon
            key={`${h}-${a}`}
            points={`${x},${y - k * s} ${x + k * s},${y} ${x},${y + k * s} ${x - k * s},${y}`}
            style={{ fill: `rgb(var(--lantern) / ${inside ? 0.75 : 0.15})` }}
          />,
        )
      }
    }
    const x1 = kind.group === 'firstHalf' ? size * 0.06 : size * 0.54
    return (
      <svg className="bet-glyph" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {cells}
        <line x1={x1} y1={size * 0.98} x2={x1 + size * 0.4} y2={size * 0.98} className="bet-glyph-tick" />
      </svg>
    )
  }

  if (kind.group === 'htft') return <HtFtWalk code={kind.htft} size={size} state={walk} />
  return null
}

const diamond = (x: number, y: number, r: number) => `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`

/**
 * HT/FT as the match's walk down the lantern: kickoff at the top, half time in the middle row, full time at the foot;
 * left is the home side ahead, centre level, right the visitor ahead. A level half time is a hollow cell (all still to
 * play for), so 0/1 and 0/2 read "holds, then breaks", and a turnaround crosses the whole lantern.
 */
function HtFtWalk({ code, size, state }: { code: string; size: number; state?: WalkState }) {
  const [first, full] = code.split('/').map(sideOfCode)
  const X = [5, 12, 19]
  const KX = 12
  const KY = 2.6
  const HT = 11
  const FT = 20.5
  const hx = X[first]
  const fx = X[full]
  const cell = (x: number, y: number, r: number, alpha: number, key: string) => (
    <polygon key={key} points={diamond(x, y, r)} style={{ fill: `rgb(var(--lantern) / ${alpha})` }} />
  )
  let path
  if (first === 1) {
    // Stop the path at the hollow cell's edge so it needs no fill behind it.
    const r = 3.4
    const edge = (dx: number, dy: number) => r / (Math.abs(dx) + Math.abs(dy))
    const t1 = edge(0, HT - KY)
    const t2 = edge(fx - hx, FT - HT)
    path = (
      <>
        <line x1={KX} y1={KY} x2={hx} y2={HT - (HT - KY) * t1} className="htft-path" />
        <line x1={hx + (fx - hx) * t2} y1={HT + (FT - HT) * t2} x2={fx} y2={FT} className="htft-path" />
        <polygon points={diamond(hx, HT, r)} className="htft-level" />
      </>
    )
  } else if (state === 'half' || state === 'none') {
    // Played and missed: what came true stays drawn, the part that did not is a ghost.
    path = (
      <>
        <line x1={KX} y1={KY} x2={hx} y2={HT} className={state === 'half' ? 'htft-path' : 'htft-ghost'} />
        <line x1={hx} y1={HT} x2={fx} y2={FT} className="htft-ghost" />
        {state === 'half' ? cell(hx, HT, 2.9, 0.8, 'ht') : <polygon points={diamond(hx, HT, 2.9)} className="htft-open" />}
      </>
    )
  } else {
    path = (
      <>
        <polyline points={`${KX},${KY} ${hx},${HT} ${fx},${FT}`} className="htft-path" />
        {cell(hx, HT, 2.9, 0.8, 'ht')}
      </>
    )
  }
  const missed = state === 'half' || state === 'none'
  return (
    <svg className="bet-glyph" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {X.flatMap((x) => [cell(x, HT, 2.2, 0.2, `h${x}`), cell(x, FT, 2.2, 0.2, `f${x}`)])}
      {cell(KX, KY, 1.8, 0.55, 'k')}
      {path}
      {missed ? (
        <polygon points={diamond(fx, FT, 3.3)} className="htft-open" />
      ) : state === 'landed' ? (
        <polygon points={diamond(fx, FT, 3.7)} className="htft-good" />
      ) : (
        cell(fx, FT, 3.7, 0.97, 'ft')
      )}
    </svg>
  )
}
