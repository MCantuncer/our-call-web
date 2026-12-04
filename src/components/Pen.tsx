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

/** The most pen marks one page may carry. */
export const PEN_BUDGET = 3
