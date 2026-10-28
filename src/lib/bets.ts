import {
  GOAL_LINES,
  GOAL_RANGES,
  GRID_SIZE,
  HT_FT,
  type GoalLine,
  type GoalRange,
  type HtFt,
  type Match,
  type RecordRow,
  type Score,
} from './football'

/**
 * One rule, on the list and on the card: a bet is a call when our chance clears what the odds need by this many
 * points. What the odds need is 1 / odds, the chance at which the bet pays back.
 */
export const CALL_MARGIN = 3
/** A record band with fewer matches than this is too early to judge by, so it never vetoes a call. */
export const RECORD_MIN_MATCHES = 200

/** Index into [home, draw, visitor]. */
export type Side = 0 | 1 | 2

export type BetKind =
  | { group: 'result'; side: Side }
  | { group: 'goals'; over: boolean; line: GoalLine }
  | { group: 'range'; range: GoalRange }
  | { group: 'firstHalf'; side: Side }
  | { group: 'secondHalf'; side: Side }
  | { group: 'htft'; htft: HtFt }
  | { group: 'score'; home: number; away: number }

export type BetGroup = BetKind['group']

/** The groups in the order the match card shows them. */
export const BET_GROUPS: readonly BetGroup[] = ['result', 'goals', 'range', 'firstHalf', 'secondHalf', 'htft', 'score']

/** The record band our chance falls in, turned to this bet's side (Under reads the Over record from the other end). */
export interface RecordBand {
  band: string
  matches: number
  /** Percent, 0 to 100. */
  said: number
  /** Percent, 0 to 100. */
  happened: number
}

export interface Bet {
  /** Unique within a match, stable across updates (e.g. "result-0", "goals-u2.5", "score-1-0"). */
  key: string
  kind: BetKind
  /** Our chance, 0 to 1. */
  ours: number
  odds: number
  /** What the odds need to pay back: 1 / odds. */
  need: number
  /** Ours minus need, in points. */
  gap: number
  record: RecordBand | null
  /** How often bets like this happened (0 to 1), when the band has enough matches to judge by. */
  recordHappened: number | null
  /** Ours clears the margin, but bets like this happened less often than the odds need. */
  vetoed: boolean
  isCall: boolean
}

export interface MatchCall {
  /** The bet with the widest gap among the calls, or null for "No bet". */
  call: Bet | null
  /** The bet nearest to a call, shown with "No bet" (it may be a vetoed one). */
  nearest: Bet | null
}

// Small slack so a gap of exactly 3 points is not lost to floating point.
const EPS = 1e-9

const sign = (home: number, away: number): Side => (home > away ? 0 : home === away ? 1 : 2)

const offered = (odds: number) => Number.isFinite(odds) && odds > 1

const SIDE_OUTCOMES = {
  result: ['home win (1)', 'draw (0)', 'visitor win (2)'],
  firstHalf: ['home ahead (1)', 'level (0)', 'visitor ahead (2)'],
  secondHalf: ['home wins the half (1)', 'half level (0)', 'visitor wins the half (2)'],
} as const

const RECORD_BET = {
  result: 'Match result',
  goals: 'Over 2.5 goals',
  range: 'Total goals range',
  firstHalf: 'First half result',
  secondHalf: 'Second half result',
  htft: 'Half-time/full-time',
  score: 'Exact score',
} as const

interface ParsedRow extends RecordRow {
  lo: number
  hi: number
}

/** Looks up the record band for a chance. Build it once per record table. */
export type RecordLookup = (kind: BetKind, ours: number) => RecordBand | null

export function recordLookup(rows: readonly RecordRow[]): RecordLookup {
  const byOutcome = new Map<string, ParsedRow[]>()
  for (const row of rows) {
    const [lo, hi] = row.band.replace('%', '').split('-').map(Number)
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue
    const key = `${row.bet}|${row.outcome}`
    const list = byOutcome.get(key) ?? []
    list.push({ ...row, lo, hi })
    byOutcome.set(key, list)
  }

  const find = (bet: string, outcome: string, percent: number) =>
    byOutcome.get(`${bet}|${outcome}`)?.find((r) => (percent >= r.lo && percent < r.hi) || (r.hi === 100 && percent >= r.lo))

  return (kind, ours) => {
    const where = recordKeyOf(kind)
    if (!where) return null
    const percent = ours * 100
    if (!where.flip) {
      const r = find(where.bet, where.outcome, percent)
      return r ? { band: r.band, matches: r.matches, said: r.said, happened: r.happened } : null
    }
    const r = find(where.bet, where.outcome, 100 - percent)
    return r ? flipRow(r) : null
  }
}

/** A record row read from the other end (Under 2.5 from Over 2.5). */
export function flipRow(r: RecordRow): RecordBand {
  const [lo, hi] = r.band.replace('%', '').split('-').map(Number)
  return { band: `${100 - hi}-${100 - lo}%`, matches: r.matches, said: 100 - r.said, happened: 100 - r.happened }
}

/**
 * Where a bet's record lives: the record's bet and outcome, and whether it is read from the other end.
 * The record holds Over 2.5 only among the goal lines; Under 2.5 is the same bands flipped.
 */
export function recordKeyOf(kind: BetKind): { bet: string; outcome: string; flip: boolean } | null {
  switch (kind.group) {
    case 'result':
    case 'firstHalf':
    case 'secondHalf':
      return { bet: RECORD_BET[kind.group], outcome: SIDE_OUTCOMES[kind.group][kind.side], flip: false }
    case 'range':
      return { bet: RECORD_BET.range, outcome: kind.range, flip: false }
    case 'htft':
      return { bet: RECORD_BET.htft, outcome: kind.htft, flip: false }
    case 'score':
      return { bet: RECORD_BET.score, outcome: `${kind.home}-${kind.away}`, flip: false }
    case 'goals':
      return kind.line === '2.5' ? { bet: RECORD_BET.goals, outcome: 'over 2.5', flip: !kind.over } : null
  }
}

function judge(key: string, kind: BetKind, ours: number, odds: number, lookup: RecordLookup): Bet {
  const need = 1 / odds
  const gap = (ours - need) * 100
  const record = lookup(kind, ours)
  const recordHappened = record && record.matches >= RECORD_MIN_MATCHES ? record.happened / 100 : null
  const clears = gap >= CALL_MARGIN - EPS
  const vetoed = clears && recordHappened !== null && recordHappened < need
  return { key, kind, ours, odds, need, gap, record, recordHappened, vetoed, isCall: clears && !vetoed }
}

const SIDES: readonly Side[] = [0, 1, 2]

/** Every bet on the match that is offered, judged against the record. */
export function betsOf(match: Match, lookup: RecordLookup): Bet[] {
  const o = match.ours
  const d = match.odds
  const bets: Bet[] = []
  const add = (key: string, kind: BetKind, ours: number | undefined, odds: number | undefined) => {
    if (ours === undefined || odds === undefined || !Number.isFinite(ours) || !offered(odds)) return
    bets.push(judge(key, kind, ours, odds, lookup))
  }

  for (const side of SIDES) add(`result-${side}`, { group: 'result', side }, o.ft[side], d.ft[side])
  for (const line of GOAL_LINES) {
    add(`goals-u${line}`, { group: 'goals', over: false, line }, 1 - o.over[line], d.under[line])
    add(`goals-o${line}`, { group: 'goals', over: true, line }, o.over[line], d.over[line])
  }
  for (const range of GOAL_RANGES) add(`range-${range}`, { group: 'range', range }, o.range[range], d.range[range])
  for (const side of SIDES) add(`firstHalf-${side}`, { group: 'firstHalf', side }, o.ht[side], d.ht[side])
  for (const side of SIDES) add(`secondHalf-${side}`, { group: 'secondHalf', side }, o['2h'][side], d['2h'][side])
  for (const htft of HT_FT) add(`htft-${htft}`, { group: 'htft', htft }, o.htft[htft], d.htft[htft])
  const grid = o.score_grid_home_rows_away_cols_0to4
  for (let home = 0; home < GRID_SIZE; home++) {
    for (let away = 0; away < GRID_SIZE; away++) {
      add(`score-${home}-${away}`, { group: 'score', home, away }, grid[home]?.[away], d.score[home]?.[away])
    }
  }
  return bets
}

/**
 * Below this chance a bet is never shown as the one that came nearest: a 130.00 exact score sits less than a point
 * under its need simply because both numbers are tiny, which says nothing to someone deciding.
 */
export const NEAREST_MIN_CHANCE = 0.1

/** The match's answer: its best call, or "No bet" with the bet that came nearest. */
export function callOf(bets: readonly Bet[]): MatchCall {
  let call: Bet | null = null
  let nearest: Bet | null = null
  let longShot: Bet | null = null
  for (const bet of bets) {
    if (bet.isCall && (!call || bet.gap > call.gap)) call = bet
    if (bet.ours >= NEAREST_MIN_CHANCE) {
      if (!nearest || bet.gap > nearest.gap) nearest = bet
    } else if (!longShot || bet.gap > longShot.gap) longShot = bet
  }
  return { call, nearest: call ?? nearest ?? longShot }
}

/** Where the dot sits, in points past the need: ours, or the record's figure when the record vetoes us. */
export const shownGap = (bet: Bet) =>
  bet.vetoed && bet.recordHappened !== null ? (bet.recordHappened - bet.need) * 100 : bet.gap

/** Did the bet land? Goals are [home, visitor]; the second half is full time minus half time. */
export function landed(kind: BetKind, result: { ft: Score; ht: Score }): boolean {
  const [fh, fa] = result.ft
  const [hh, ha] = result.ht
  const total = fh + fa
  switch (kind.group) {
    case 'result':
      return sign(fh, fa) === kind.side
    case 'firstHalf':
      return sign(hh, ha) === kind.side
    case 'secondHalf':
      return sign(fh - hh, fa - ha) === kind.side
    case 'htft': {
      const [first, full] = kind.htft.split('/').map(sideOfCode)
      return sign(hh, ha) === first && sign(fh, fa) === full
    }
    case 'goals':
      return kind.over ? total > Number(kind.line) : total < Number(kind.line)
    case 'range': {
      const [lo, hi] = kind.range === '6+' ? [6, Infinity] : kind.range.split('-').map(Number)
      return total >= lo && total <= hi
    }
    case 'score':
      return fh === kind.home && fa === kind.away
  }
}

/** iddaa code to side: "1" home, "0" draw, "2" visitor. */
export function sideOfCode(code: string): Side {
  if (code === '1') return 0
  if (code === '0') return 1
  if (code === '2') return 2
  throw new Error(`Unknown side code: ${code}`)
}

/**
 * The bet's slice of the full-time score grid (home goals, visitor goals), for bets that are one: the result,
 * goals, goal ranges and exact scores. Half bets and HT/FT are not regions of the full-time grid.
 */
export function regionOf(kind: BetKind): ((home: number, away: number) => boolean) | null {
  switch (kind.group) {
    case 'result':
      return (h, a) => sign(h, a) === kind.side
    case 'goals': {
      const line = Number(kind.line)
      return kind.over ? (h, a) => h + a > line : (h, a) => h + a < line
    }
    case 'range': {
      const [lo, hi] = kind.range === '6+' ? [6, Infinity] : kind.range.split('-').map(Number)
      return (h, a) => h + a >= lo && h + a <= hi
    }
    case 'score':
      return (h, a) => h === kind.home && a === kind.away
    default:
      return null
  }
}

/** The side a bet backs, for the club light at its crest: home, visitor, or neither (draws, goals, scores). */
export function backs(kind: BetKind): 'home' | 'away' | null {
  const side =
    kind.group === 'result' || kind.group === 'firstHalf' || kind.group === 'secondHalf'
      ? kind.side
      : kind.group === 'htft'
        ? sideOfCode(kind.htft.split('/')[1])
        : null
  return side === 0 ? 'home' : side === 2 ? 'away' : null
}
