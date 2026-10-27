import { GRID_SIZE } from '../lib/football'

/**
 * The match's picture: its score grid turned 45° into a lantern. 0–0 sits at the top, home goals run down-left and
 * visitor goals down-right, and each cell glows by our chance of that score. When a bet is given, its cells glow and
 * the rest dim, and its edge is drawn: in the pen's ink for a call, in ghost for "No bet".
 */
export function Lantern({
  grid,
  region,
  isCall = false,
  width = 236,
  labels = true,
}: {
  grid: number[][]
  region?: ((home: number, away: number) => boolean) | null
  isCall?: boolean
  width?: number
  labels?: boolean
}) {
  const s = width / 10
  const cx = width / 2
  const k = 0.9
  const max = Math.max(...grid.flat(), 1e-9)
  const at = (h: number, a: number): [number, number] => [cx + (a - h) * s, (h + a + 1) * s]
  const inside = (h: number, a: number) => h >= 0 && a >= 0 && h < GRID_SIZE && a < GRID_SIZE && Boolean(region?.(h, a))

  const cells = []
  const words = []
  for (let h = 0; h < GRID_SIZE; h++) {
    for (let a = 0; a < GRID_SIZE; a++) {
      const r = Math.sqrt((grid[h]?.[a] ?? 0) / max)
      const alpha = region ? (region(h, a) ? 0.2 + 0.7 * r : 0.05 + 0.16 * r) : 0.07 + 0.5 * r
      const [x, y] = at(h, a)
      cells.push(
        <polygon
          key={`c${h}-${a}`}
          points={`${x},${y - k * s} ${x + k * s},${y} ${x},${y + k * s} ${x - k * s},${y}`}
          style={{ fill: `rgb(var(--lantern) / ${alpha.toFixed(3)})` }}
        />,
      )
      if (labels) {
        words.push(
          <text key={`t${h}-${a}`} x={x} y={y + 4} className={alpha > 0.42 ? 'lantern-label lantern-label-lit' : 'lantern-label'}>
            {h}–{a}
          </text>,
        )
      }
    }
  }

  // The bet's edge: every side of a cell in the bet whose neighbour is not.
  let edge = ''
  if (region) {
    for (let h = 0; h < GRID_SIZE; h++) {
      for (let a = 0; a < GRID_SIZE; a++) {
        if (!inside(h, a)) continue
        const [x, y] = at(h, a)
        const top = `${x},${y - s}`
        const right = `${x + s},${y}`
        const bottom = `${x},${y + s}`
        const left = `${x - s},${y}`
        if (!inside(h - 1, a)) edge += `M${top}L${right}`
        if (!inside(h, a + 1)) edge += `M${right}L${bottom}`
        if (!inside(h + 1, a)) edge += `M${bottom}L${left}`
        if (!inside(h, a - 1)) edge += `M${left}L${top}`
      }
    }
  }

  const pad = 4
  return (
    <svg
      className="lantern"
      width={width + pad * 2}
      height={width + pad * 2}
      viewBox={`${-pad} ${-pad} ${width + pad * 2} ${width + pad * 2}`}
      aria-hidden="true"
    >
      {cells}
      {edge ? <path d={edge} className={isCall ? 'lantern-edge lantern-edge-call' : 'lantern-edge'} /> : null}
      {words}
    </svg>
  )
}
