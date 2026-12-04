/**
 * How bets are written for the viewer. In Turkey (the home market) it is iddaa's own: 1 home, 0 draw, 2 visitor,
 * and half-time/full-time as "1/2". Other countries (1 / X / 2) come with their own odds source.
 */
export interface Notation {
  /** Codes for [home, draw, visitor]. */
  codes: readonly [string, string, string]
}

export const TURKEY: Notation = { codes: ['1', '0', '2'] }

export function useNotation(): Notation {
  return TURKEY
}
