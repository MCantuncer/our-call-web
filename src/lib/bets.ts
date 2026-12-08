import {
  GOAL_LINES,
  GOAL_RANGES,
  GRID_SIZE,
  HANDICAP_LINES,
  HT_FT,
  MIX_LINES,
  TEAM_LINES,
  type BoldRow,
  type GoalLine,
  type GoalRange,
  type HandicapLine,
  type HtFt,
  type MixLine,
  type TeamLine,
  type Match,
  type PlotTwistRecord,
  type RecordRow,
  type Score,
  type WhyNotRow,
} from './football'

/**
 * One rule, on the list and on the card: a call is a bold belief of ours. We give the bet at least BOLD_TIMES its
 * usual rate in that league, at least BOLD_FLOOR, and our bold beliefs of that kind held up in the blind record.
 * iddaa's price is shown next to it, but it never makes or breaks a call.
 */
export const BOLD_TIMES = 1.3
export const BOLD_FLOOR = 0.25
/**
 * The Solid shown on a match: of its held bold beliefs we give SOLID_FLOOR to SOLID_CAP and iddaa prices at least
 * SOLID_MIN_ODDS, the one we are surest of. Nothing under 1.22 (Can 2026-12-05: "a 10-year-old would pick those"); the
 * bold record is built on bets priced 1.22+ too, so a kind is held only if it held at those prices. Blind 2021-26:
 * about 1,220 a season, said 59% happened 62%, every blind season and 5 of 7 older (without the floor: 1,110 at 71%,
 * half of them under 1.22). Above the cap a belief is near-certain and says little.
 */
export const SOLID_FLOOR = 0.5
export const SOLID_CAP = 0.75
export const SOLID_MIN_ODDS = 1.22
/** A record band with fewer matches than this is too early to judge by. */
export const RECORD_MIN_MATCHES = 200
/**
 * A "why not" belief: a usually-rare outcome (usual under WHY_NOT_USUAL) we give WHY_NOT_FLOOR to BOLD_FLOOR, at
 * least WHY_NOT_TIMES its usual rate. 19% and 1.6 times keep the why nots we are surest of: about 160 a season
 * landing 23% (blind 2021-26, every season above the 16% of the wider 12% / 1.3 times set it replaces).
 */
export const WHY_NOT_FLOOR = 0.19
export const WHY_NOT_TIMES = 1.6
export const WHY_NOT_USUAL = 0.3
/**
 * Both teams score and team goals can be Solid calls but not "why not" ones (as why nots they said more than happened
 * in some blind seasons). Handicaps can be both: at 19%+ and 1.6 times usual the winning margins (home by exactly 2,
 * visitor by exactly 2, visitor by 3+) held in all 5 blind and 7 older seasons, about 380 more why nots a season
 * landing 22% (Can, 2026-12-05). Test: project files our-call-design/more-calls/.
 */
const SOLID_ONLY: ReadonlySet<BetGroup> = new Set<BetGroup>(['btts', 'teamGoals'])
/**
 * Mix bets ("1 ve Üst 2.5", "1 ve KG Var", Can 2026-12-06) show our chance and iddaa's price but are never a call: as
 * Solids they landed under what we said in 2024-25 (said 60.5%, happened 56.1%) on the current model. The api keeps no
 * bold record for them either. Test: project files our-call-design/mix-bets/.
 */
const SHOWN_ONLY: ReadonlySet<BetGroup> = new Set<BetGroup>(['resultGoals', 'resultBtts'])
/**
 * A "plot twist" (Can, 2026-12-06): a half-time/full-time reversal, 1/2 or 2/1, we give at least PLOT_TWIST_FLOOR and
 * PLOT_TWIST_TIMES its usual rate; per match the one with the most times usual. About one a week, landing about 1 in
 * 20: blind 2021-26 said 4.9% happened 6.0% (215), older 2014-21 said 4.7% happened 4.7% (446). Any price.
 * Test: project files our-call-design/plot-twist/ (twist_live.py, on the site's own chances).
 */
export const PLOT_TWIST_FLOOR = 0.044
export const PLOT_TWIST_TIMES = 1.7
export const PLOT_TWIST_BETS: ReadonlySet<string> = new Set(['htft-1/2', 'htft-2/1'])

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
  | { group: 'btts'; yes: boolean }
  | { group: 'teamGoals'; team: 'home' | 'away'; over: boolean; line: TeamLine }
  | { group: 'handicap'; line: HandicapLine; side: Side }
  | { group: 'resultGoals'; side: Side; over: boolean; line: MixLine }
  | { group: 'resultBtts'; side: Side; yes: boolean }

export type BetGroup = BetKind['group']

/** The groups in the order the match card shows them. */
export const BET_GROUPS: readonly BetGroup[] = [
  'result',
  'goals',
  'range',
  'btts',
  'teamGoals',
  'handicap',
  'resultGoals',
  'resultBtts',
  'firstHalf',
  'secondHalf',
  'htft',
  'score',
]

/** iddaa's code for a side, as the record files write it: home 1, draw 0, visitor 2. */
const CODES = ['1', '0', '2'] as const

/** The record band our chance falls in, turned to this bet's side (Under reads the Over record from the other end). */
export interface RecordBand {
  band: string
  matches: number
  /** Percent, 0 to 100. */
  said: number
  /** Percent, 0 to 100. */
  happened: number
}

/** How our bold beliefs of one kind did in the blind record. Percent, 0 to 100. */
export interface BoldBand {
  /** How many times the usual rate: "1.3-1.6", "1.6-2" or "2+". */
  times: string
  matches: number
  usual: number
  said: number
  happened: number
}

export interface Bet {
  /** Unique within a match, stable across updates (e.g. "result-0", "goals-u2.5", "score-1-0"). */
  key: string
  kind: BetKind
  /** Our chance, 0 to 1. */
  ours: number
  /** iddaa's price. */
  odds: number
  /** iddaa's own chance for the bet with its cut removed (0 to 1), when it prices every side of the market. */
  iddaa: number | null
  /** How often this happens in the league (0 to 1), when we know it. */
  usual: number | null
  /** Ours over usual. */
  times: number | null
  /** Ours minus usual, in points: how much more we believe it than usual. */
  lift: number | null
  /** The record band our chance falls in. */
  record: RecordBand | null
  /** Ours is bold: at least BOLD_TIMES the usual rate and at least BOLD_FLOOR. */
  isBold: boolean
  /** The blind record of bold beliefs like this one, when it is bold. */
  bold: BoldBand | null
  /** Bold, and bold beliefs like it happened at least as often as we said, over enough matches. */
  held: boolean
  /** iddaa believes it more than we do: its chance without its cut is above ours. Info only: not a reason either way. */
  outBelieved: boolean
  /**
   * Held: a call. iddaa's price no longer stops one (Can, 2026-12-05): replayed 2014-26, calls kept only where iddaa
   * believed less than us said 57% and landed 52% (iddaa had it right); held calls at any price land at what we say.
   */
  isCall: boolean
  /** A "why not": usually rare, we give it 12-25% and 1.3 times usual, its kind held up blind and in the older
   * seasons, and iddaa doesn't believe it more than we do. */
  isWhyNot: boolean
  /** The record of "why not" beliefs like this one, when it is one. */
  whyNot: WhyNotBand | null
}

/** How "why not" beliefs of one kind did: blind (2021-26) and in the older seasons (2014-21). Percent, 0 to 100. */
export interface WhyNotBand extends BoldBand {
  olderMatches: number
  olderSaid: number | null
  olderHappened: number | null
}

export interface MatchCall {
  /** The surest Solid (SOLID_FLOOR to SOLID_CAP), or null for "No call". */
  call: Bet | null
  /** With "No call": the bold belief iddaa's price was too short for, else our likeliest result. */
  nearest: Bet | null
  /** Only on matches frozen before 2026-12-05: no call because iddaa believed our boldest belief more than we did. */
  short: boolean
  /** The boldest "why not": a more specific belief, likely enough and honest in both records. */
  whyNot: Bet | null
  /** The plot twist: a half-time/full-time reversal we believe much more than usual. Rare, and a long shot. */
  plotTwist: Bet | null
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
    default:
      // Both teams score, team goals and handicaps have no said-vs-happened table yet: only the bold records.
      return null
  }
}

/** Looks up the bold record for a bet key and how many times its usual rate we gave it. */
export type BoldLookup = (key: string, times: number) => BoldBand | null

export function boldBandOf(times: number): string | null {
  if (times < BOLD_TIMES - EPS) return null
  return times < 1.6 ? '1.3-1.6' : times < 2 ? '1.6-2' : '2+'
}

/** Looks up the "why not" record for a bet key and how many times its usual rate we gave it. */
export type WhyNotLookup = (key: string, times: number) => WhyNotBand | null

export function whyNotLookup(rows: readonly WhyNotRow[] | undefined): WhyNotLookup {
  const at = new Map((rows ?? []).map((r) => [`${r.bet}|${r.times}`, r]))
  return (key, times) => {
    const band = boldBandOf(times)
    const r = band ? at.get(`${key}|${band}`) : undefined
    return r
      ? {
          times: r.times,
          matches: r.matches,
          usual: r.usual,
          said: r.said,
          happened: r.happened,
          olderMatches: r.older_matches,
          olderSaid: r.older_said,
          olderHappened: r.older_happened,
        }
      : null
  }
}

/** A "why not" kind holds up: enough blind matches, and it happened at least as often as we said, blind and older. */
const whyNotHeld = (b: WhyNotBand) =>
  b.matches >= RECORD_MIN_MATCHES &&
  b.happened >= b.said &&
  b.olderSaid !== null &&
  b.olderHappened !== null &&
  b.olderHappened >= b.olderSaid

export function boldLookup(rows: readonly BoldRow[] | undefined): BoldLookup {
  const at = new Map((rows ?? []).map((r) => [`${r.bet}|${r.times}`, r]))
  return (key, times) => {
    const band = boldBandOf(times)
    const r = band ? at.get(`${key}|${band}`) : undefined
    return r ? { times: r.times, matches: r.matches, usual: r.usual, said: r.said, happened: r.happened } : null
  }
}

/** A cup's own record first (where it has the kind's band), then the leagues' record. */
export function boldLookupFor(own: BoldLookup | undefined, shared: BoldLookup): BoldLookup {
  return own ? (key, times) => own(key, times) ?? shared(key, times) : shared
}

/** The league's usual rate for a bet, 0 to 1; null where we don't keep one (exact scores). */
export function usualOf(kind: BetKind, match: Match): number | null {
  const u = match.usual
  if (!u) return null
  switch (kind.group) {
    case 'result':
      return u.ft[kind.side]
    case 'firstHalf':
      return u.ht[kind.side]
    case 'secondHalf':
      return u['2h'][kind.side]
    case 'htft':
      return u.htft[kind.htft]
    case 'goals':
      return kind.over ? u.over[kind.line] : 1 - u.over[kind.line]
    case 'range':
      return u.range[kind.range]
    case 'score':
      return u.score?.[kind.home]?.[kind.away] ?? null
    case 'btts':
      return u.btts === undefined ? null : kind.yes ? u.btts : 1 - u.btts
    case 'teamGoals': {
      const over = (kind.team === 'home' ? u.home_goals : u.away_goals)?.[kind.line]
      return over === undefined ? null : kind.over ? over : 1 - over
    }
    case 'handicap':
      return u.handicap?.[kind.line]?.[kind.side] ?? null
    case 'resultGoals':
      return u.result_goals?.[kind.line]?.[kind.over ? 'over' : 'under']?.[kind.side] ?? null
    case 'resultBtts':
      return u.result_btts?.[kind.yes ? 'yes' : 'no']?.[kind.side] ?? null
  }
}

const MIN_SCORE_CELLS = 20

/** Sums 1 / price over a market's sides; null when a side is not offered, so the cut can't be taken out. */
function bookOf(prices: readonly number[]): number | null {
  if (!prices.length || !prices.every(offered)) return null
  return prices.reduce((sum, p) => sum + 1 / p, 0)
}

/** iddaa's chance for a bet without its cut: 1 / price over the market's 1 / price sum; exact scores use the 0-4 grid. */
export function iddaaOf(kind: BetKind, odds: number, match: Match): number | null {
  const d = match.odds
  let book: number | null
  switch (kind.group) {
    case 'result':
      book = bookOf(d.ft)
      break
    case 'firstHalf':
      book = bookOf(d.ht)
      break
    case 'secondHalf':
      book = bookOf(d['2h'])
      break
    case 'htft':
      book = bookOf(HT_FT.map((h) => d.htft[h]))
      break
    case 'goals':
      book = bookOf([d.over[kind.line], d.under[kind.line]])
      break
    case 'range':
      book = bookOf(GOAL_RANGES.map((r) => d.range[r]))
      break
    case 'score': {
      // iddaa's exact-score market runs past 4 goals; the cells we keep give a smaller book, so iddaa's chance comes
      // out a little high, never low: a "price too short" errs on the safe side. Too few cells and we don't judge.
      const cells = d.score.flat().filter(offered)
      book = cells.length >= MIN_SCORE_CELLS ? cells.reduce((sum, p) => sum + 1 / p, 0) : null
      break
    }
    case 'btts':
      book = d.btts ? bookOf(d.btts) : null
      break
    case 'teamGoals': {
      const g = kind.team === 'home' ? d.home_goals : d.away_goals
      book = g ? bookOf([g.over[kind.line], g.under[kind.line]]) : null
      break
    }
    case 'handicap':
      book = d.handicap ? bookOf(d.handicap[kind.line]) : null
      break
    case 'resultGoals': {
      const m = d.result_goals?.[kind.line]
      book = m ? bookOf([...m.over, ...m.under]) : null
      break
    }
    case 'resultBtts':
      book = d.result_btts ? bookOf([...d.result_btts.yes, ...d.result_btts.no]) : null
      break
  }
  return book && offered(odds) ? 1 / odds / book : null
}

interface Records {
  lookup: RecordLookup
  bolds: BoldLookup
  whyNots: WhyNotLookup
}

function judge(key: string, kind: BetKind, ours: number, odds: number, usual: number | null, iddaa: number | null, { lookup, bolds, whyNots }: Records): Bet {
  const ok = usual !== null && Number.isFinite(usual) && usual > 0
  const times = ok ? ours / usual : null
  const lift = ok ? (ours - usual) * 100 : null
  const isBold = times !== null && times >= BOLD_TIMES - EPS && ours >= BOLD_FLOOR - EPS
  const bold = isBold && times !== null ? bolds(key, times) : null
  const held = !SHOWN_ONLY.has(kind.group) && isBold && bold !== null && bold.matches >= RECORD_MIN_MATCHES && bold.happened >= bold.said
  const outBelieved = iddaa === null || iddaa > ours + EPS
  const rare =
    !SOLID_ONLY.has(kind.group) &&
    !SHOWN_ONLY.has(kind.group) &&
    ok &&
    times !== null &&
    times >= WHY_NOT_TIMES - EPS &&
    ours >= WHY_NOT_FLOOR - EPS &&
    ours < BOLD_FLOOR - EPS &&
    usual < WHY_NOT_USUAL
  const whyNot = rare && times !== null ? whyNots(key, times) : null
  return {
    key,
    kind,
    ours,
    odds,
    iddaa,
    usual: ok ? usual : null,
    times,
    lift,
    record: lookup(kind, ours),
    isBold,
    bold,
    held,
    outBelieved,
    isCall: held,
    whyNot,
    isWhyNot: whyNot !== null && whyNotHeld(whyNot), // any price, like calls (Can, 2026-12-05)
  }
}

const SIDES: readonly Side[] = [0, 1, 2]

/** Every bet on the match that iddaa offers, judged against the league's usual rates and the bold record. */
export function betsOf(match: Match, lookup: RecordLookup, bolds: BoldLookup = () => null, whyNots: WhyNotLookup = () => null): Bet[] {
  const records = { lookup, bolds, whyNots }
  const o = match.ours
  const d = match.odds
  const bets: Bet[] = []
  const add = (key: string, kind: BetKind, ours: number | undefined, odds: number | undefined) => {
    if (ours === undefined || odds === undefined || !Number.isFinite(ours) || !offered(odds)) return
    bets.push(judge(key, kind, ours, odds, usualOf(kind, match), iddaaOf(kind, odds, match), records))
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
  if (o.btts !== undefined && d.btts) {
    add('btts-yes', { group: 'btts', yes: true }, o.btts, d.btts[0])
    add('btts-no', { group: 'btts', yes: false }, 1 - o.btts, d.btts[1])
  }
  for (const team of ['home', 'away'] as const) {
    const ours = team === 'home' ? o.home_goals : o.away_goals
    const odds = team === 'home' ? d.home_goals : d.away_goals
    if (!ours || !odds) continue
    for (const line of TEAM_LINES) {
      add(`${team}Goals-o${line}`, { group: 'teamGoals', team, over: true, line }, ours[line], odds.over[line])
      add(`${team}Goals-u${line}`, { group: 'teamGoals', team, over: false, line }, 1 - ours[line], odds.under[line])
    }
  }
  if (o.handicap && d.handicap) {
    for (const line of HANDICAP_LINES) {
      for (const side of SIDES) {
        add(`handicap${line}-${CODES[side]}`, { group: 'handicap', line, side }, o.handicap[line]?.[side], d.handicap[line]?.[side])
      }
    }
  }
  if (o.result_goals && d.result_goals) {
    for (const line of MIX_LINES) {
      for (const side of SIDES) {
        for (const over of [true, false]) {
          const ou = over ? 'over' : 'under'
          add(`resultGoals-${CODES[side]}-${ou[0]}${line}`, { group: 'resultGoals', side, over, line }, o.result_goals[line]?.[ou]?.[side], d.result_goals[line]?.[ou]?.[side])
        }
      }
    }
  }
  if (o.result_btts && d.result_btts) {
    for (const side of SIDES) {
      for (const yes of [true, false]) {
        const yn = yes ? 'yes' : 'no'
        add(`resultBtts-${CODES[side]}-${yn}`, { group: 'resultBtts', side, yes }, o.result_btts[yn]?.[side], d.result_btts[yn]?.[side])
      }
    }
  }
  const grid = o.score_grid_home_rows_away_cols_0to4
  for (let home = 0; home < GRID_SIZE; home++) {
    for (let away = 0; away < GRID_SIZE; away++) {
      add(`score-${home}-${away}`, { group: 'score', home, away }, grid[home]?.[away], d.score[home]?.[away])
    }
  }
  return bets
}

/**
 * Orders bets boldest first: the most times their usual rate, then the most points over it. Points alone would
 * always pick the plain win, the bet everyone (iddaa too) already leans to.
 */
export const boldestFirst = (a: Bet, b: Bet) => (b.times ?? 0) - (a.times ?? 0) || (b.lift ?? 0) - (a.lift ?? 0)
/**
 * Sorts the bet we give the higher chance first, then the bolder one. A match's "why not" is picked this way (Can,
 * 2026-12-07): by most times usual, the pick landed under what we said in 2 of 5 blind seasons; surest first holds in
 * 5 of 5 (said 21.4%, happened 21.9%) and 5 of 7 older, as before. Test: project files our-call-design/why-not-variety/.
 */
export const surestFirst = (a: Bet, b: Bet) => (Math.abs(b.ours - a.ours) > EPS ? b.ours - a.ours : boldestFirst(a, b))

/** Every half-time and full-time score up to five goals a side in each half. */
const STATES: { ht: Score; ft: Score }[] = []
for (let a = 0; a <= 5; a++)
  for (let b = 0; b <= 5; b++)
    for (let c = 0; c <= 5; c++) for (let d = 0; d <= 5; d++) STATES.push({ ht: [a, b], ft: [a + c, b + d] })

const backing = new Map<string, boolean>()
/** Whenever `narrow` lands, `wide` lands too: a 0/2 half-time/full-time backs the visitor's win. */
export function backsUp(narrow: Bet, wide: Bet): boolean {
  const key = `${narrow.key}>${wide.key}`
  let ok = backing.get(key)
  if (ok === undefined) {
    ok = STATES.every((s) => !landed(narrow.kind, s) || landed(wide.kind, s))
    backing.set(key, ok)
  }
  return ok
}

/**
 * The match's answer. The "why not" comes first (the one we are surest of, surestFirst), and the call is then the surest Solid it backs, so the two tell one
 * story (Spurs v Arsenal: the visitor to win, and why not 0/2). Without a "why not", the surest Solid (SOLID_FLOOR to
 * SOLID_CAP); else "No call" with our likeliest result.
 */
/** A held bold belief we give SOLID_FLOOR up to SOLID_CAP, priced SOLID_MIN_ODDS or more: one a match can show as its Solid. */
export const isSolid = (bet: Bet) =>
  bet.isCall && bet.ours >= SOLID_FLOOR - EPS && bet.ours < SOLID_CAP - EPS && bet.odds >= SOLID_MIN_ODDS - EPS

/** Plot twists show only with a record of this rule that lands at least at what we say, blind and older. */
export const plotTwistsHeld = (record: PlotTwistRecord | undefined | null) =>
  !!record &&
  Math.abs(record.floor - PLOT_TWIST_FLOOR) <= EPS &&
  Math.abs(record.times - PLOT_TWIST_TIMES) <= EPS &&
  record.blind.matches >= RECORD_MIN_MATCHES &&
  record.blind.happened >= record.blind.said &&
  record.older.happened >= record.older.said

/** Plot twists show in a league only when the record held (plotTwistsHeld) and is about that league. */
export const plotTwistsIn = (record: PlotTwistRecord | undefined | null, league: string) =>
  plotTwistsHeld(record) && !!record?.league_names?.includes(league)

/** A reversal we give PLOT_TWIST_FLOOR and PLOT_TWIST_TIMES its usual rate or more: a match's plot twist, at any price. */
export const isPlotTwist = (bet: Bet) =>
  PLOT_TWIST_BETS.has(bet.key) && bet.times !== null && bet.ours >= PLOT_TWIST_FLOOR - EPS && bet.times >= PLOT_TWIST_TIMES - EPS

/** `plotTwists`: the file's plot twist record held up (plotTwistsHeld); without it no match shows one. */
export function callOf(bets: readonly Bet[], plotTwists = false): MatchCall {
  let whyNot: Bet | null = null
  for (const bet of bets) if (bet.isWhyNot && (!whyNot || surestFirst(bet, whyNot) < 0)) whyNot = bet
  const fits = (bet: Bet) => !whyNot || backsUp(whyNot, bet)
  let call: Bet | null = null
  let likeliest: Bet | null = null
  for (const bet of bets) {
    if (isSolid(bet) && fits(bet) && (!call || bet.ours > call.ours + EPS || (Math.abs(bet.ours - call.ours) <= EPS && boldestFirst(bet, call) < 0)))
      call = bet
    if (bet.kind.group === 'result' && (!likeliest || bet.ours > likeliest.ours)) likeliest = bet
  }
  let plotTwist: Bet | null = null
  if (plotTwists) for (const bet of bets) if (isPlotTwist(bet) && (!plotTwist || boldestFirst(bet, plotTwist) < 0)) plotTwist = bet
  // `short` stays false now; matches frozen before 2026-12-05 keep their stamped "price too short".
  return { call, nearest: call ?? likeliest, short: false, whyNot, plotTwist }
}

/** Where a bet sits on the line, in steps of a tenth of the usual rate: 0 is usual, 3 is a bold 1.3 times. */
export const lineAt = (bet: Bet) => (bet.times === null ? -2.2 : (bet.times - 1) * 10)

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
    default: {
      const region = regionOf(kind)
      return region ? region(fh, fa) : false
    }
  }
}

/** How a played half-time/full-time bet went: landed, or missed with its half-time side true ('half') or not ('none'). */
export function walkOf(kind: BetKind, result: { ft: Score; ht: Score } | undefined): 'landed' | 'half' | 'none' | undefined {
  if (kind.group !== 'htft' || !result) return undefined
  if (landed(kind, result)) return 'landed'
  return sign(result.ht[0], result.ht[1]) === sideOfCode(kind.htft.split('/')[0]) ? 'half' : 'none'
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
    case 'btts':
      return kind.yes ? (h, a) => h > 0 && a > 0 : (h, a) => h === 0 || a === 0
    case 'teamGoals': {
      const line = Number(kind.line)
      const goals = kind.team === 'home' ? (h: number) => h : (_h: number, a: number) => a
      return kind.over ? (h, a) => goals(h, a) > line : (h, a) => goals(h, a) < line
    }
    case 'handicap': {
      const start = Number(kind.line)
      return (h, a) => sign(h + start, a) === kind.side
    }
    case 'resultGoals': {
      const line = Number(kind.line)
      return kind.over ? (h, a) => sign(h, a) === kind.side && h + a > line : (h, a) => sign(h, a) === kind.side && h + a < line
    }
    case 'resultBtts':
      return (h, a) => sign(h, a) === kind.side && (h > 0 && a > 0) === kind.yes
    default:
      return null
  }
}

/** The side a bet backs, for the club light at its crest: home, visitor, or neither (draws, goals, scores). */
export function backs(kind: BetKind): 'home' | 'away' | null {
  if (kind.group === 'teamGoals') return kind.over ? kind.team : null
  const side =
    kind.group === 'result' ||
    kind.group === 'firstHalf' ||
    kind.group === 'secondHalf' ||
    kind.group === 'handicap' ||
    kind.group === 'resultGoals' ||
    kind.group === 'resultBtts'
      ? kind.side
      : kind.group === 'htft'
        ? sideOfCode(kind.htft.split('/')[1])
        : null
  return side === 0 ? 'home' : side === 2 ? 'away' : null
}
