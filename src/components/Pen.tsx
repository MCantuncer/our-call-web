/**
 * The house's pen: at most three marks a page. A strike goes through a figure the record corrected; the corrected
 * figure is written beside it by hand.
 */
export function PenStrike({ width }: { width: number }) {
  return (
    <svg className="pen pen-strike" width={width + 6} height={10} viewBox={`0 0 ${width + 6} 10`} aria-hidden="true">
      <path d={`M1,7.5 C${width * 0.3},5.8 ${width * 0.7},4.2 ${width + 5},2.4`} />
    </svg>
  )
}

/** A seeded wobble, so a ring is hand-drawn but the same on every render. */
const wobble = (i: number, seed: number) => Math.sin(i * 12.9898 + seed * 78.233) * 0.5

/** A hand-drawn ring, a little open where the pen started, around a mark (never around a number). */
export function PenRing({ radius = 10, seed = 7 }: { radius?: number; seed?: number }) {
  const steps = 34
  let d = ''
  for (let i = 0; i <= steps + 6; i++) {
    const t = (i / steps) * Math.PI * 2 - 0.7
    const r = radius * (1 + 0.05 * wobble(i, seed)) + i * 0.07
    const x = radius + 4 + Math.cos(t) * r * 1.12
    const y = radius + 4 + Math.sin(t) * r * 0.9
    d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }
  const size = radius * 2 + 8
  return (
    <svg className="pen pen-ring" width={size * 1.12} height={size} viewBox={`0 0 ${size * 1.12} ${size}`} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

/** The most pen marks one page may carry. */
export const PEN_BUDGET = 3
