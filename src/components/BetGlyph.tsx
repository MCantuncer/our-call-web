import { regionOf, sideOfCode, type BetKind } from '../lib/bets'
import { GRID_SIZE } from '../lib/football'

/**
 * The bet's glyph: its own slice of the match's lantern (the score grid turned 45°, 0–0 at the top, home goals
 * down-left, visitor goals down-right). Cells in the bet glow by our chance; the rest stay dim.
 * Half bets show a small 3×3 lantern with a tick under the half; HT/FT shows the path from half time to full time.
 */
export function BetGlyph({ kind, grid, size = 24 }: { kind: BetKind; grid: number[][]; size?: number }) {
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

  if (kind.group === 'htft') {
    const [first, full] = kind.htft.split('/').map(sideOfCode)
    const xs = [size * 0.18, size * 0.5, size * 0.82]
    const y1 = size * 0.2
    const y2 = size * 0.82
    return (
      <svg className="bet-glyph" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <line x1={xs[first]} y1={y1} x2={xs[full]} y2={y2} className="bet-glyph-path" />
        {xs.map((x, i) => (
          <g key={i}>
            <circle cx={x} cy={y1} r={i === first ? 3 : 1.8} className={i === first ? 'bet-glyph-on' : 'bet-glyph-off'} />
            <circle cx={x} cy={y2} r={i === full ? 3 : 1.8} className={i === full ? 'bet-glyph-on' : 'bet-glyph-off'} />
          </g>
        ))}
      </svg>
    )
  }
  return null
}
