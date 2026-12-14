import type { Kupon } from './kupons'
import type { DayScorecard } from './scorecard'

/** What the football API serves for one match day. Arrays of three are always [home, draw, visitor]. */

export type Trio = [number, number, number]
export type GoalLine = '0.5' | '1.5' | '2.5' | '3.5' | '4.5'
export type GoalRange = '0-1' | '2-3' | '4-5' | '6+'
/** Half-time / full-time in iddaa notation: 1 home, 0 draw, 2 visitor. */
export type HtFt = '1/1' | '1/0' | '1/2' | '0/1' | '0/0' | '0/2' | '2/1' | '2/0' | '2/2'

/** One side's own goals, over or under. */
export type TeamLine = '0.5' | '1.5' | '2.5'
/** iddaa's handicap result: the goals the home side starts with. -1 is iddaa's (0:1), +1 its (1:0). */
export type HandicapLine = '-2' | '-1' | '+1' | '+2'
/** iddaa's "Maç Sonucu ve Alt/Üst" lines: the result and the match goals, both. */
export type MixLine = '1.5' | '2.5' | '3.5' | '4.5'
/** A mix bet's three results [home, draw, visitor] with the goals over or under the line, or both teams scoring or not. */
export interface MixGoals {
  over: Trio
  under: Trio
}
export interface MixBtts {
  yes: Trio
  no: Trio
}

export const GOAL_LINES: readonly GoalLine[] = ['0.5', '1.5', '2.5', '3.5', '4.5']
export const TEAM_LINES: readonly TeamLine[] = ['0.5', '1.5', '2.5']
export const HANDICAP_LINES: readonly HandicapLine[] = ['-2', '-1', '+1', '+2']
export const MIX_LINES: readonly MixLine[] = ['1.5', '2.5', '3.5', '4.5']
export const GOAL_RANGES: readonly GoalRange[] = ['0-1', '2-3', '4-5', '6+']
export const HT_FT: readonly HtFt[] = ['1/1', '1/0', '1/2', '0/1', '0/0', '0/2', '2/1', '2/0', '2/2']
/** The exact-score grid runs 0 to 4 goals a side. */
export const GRID_SIZE = 5

export interface Club {
  name: string
  short: string
  crest: string
  /** Three-letter code (TOT, SGE), where the API sends it. */
  code?: string
}

/** One of a side's recent league matches, from that side's view. */
export interface FormResult {
  date: string
  opponent: string
  opponentShort: string
  opponentCode?: string
  opponentCrest: string
  venue: 'H' | 'A'
  for: number
  against: number
  /** The half-time score from the same side's view; null where the source has none. */
  htFor?: number | null
  htAgainst?: number | null
}

/** A past meeting of the two clubs, as it was played (home and away are short names). */
export interface Meeting {
  date: string
  home: string
  away: string
  homeGoals: number
  awayGoals: number
  homeHtGoals?: number | null
  awayHtGoals?: number | null
}

/** Context for the card, never an input to our chances: each side's last 5 and their last meetings, oldest first. */
export interface Form {
  upTo: string
  home: FormResult[]
  away: FormResult[]
  meetings: Meeting[]
}

/** Our chances, all from one score grid per half. */
export interface Chances {
  ft: Trio
  ht: Trio
  '2h': Trio
  htft: Record<HtFt, number>
  over: Record<GoalLine, number>
  range: Record<GoalRange, number>
  /** Rows are home goals, columns visitor goals, 0 to 4. */
  score_grid_home_rows_away_cols_0to4: number[][]
  /** Both teams score (missing from older files, as are the side bets below). */
  btts?: number
  /** Each side's own goals: the chance of over each line. */
  home_goals?: Record<TeamLine, number>
  away_goals?: Record<TeamLine, number>
  /** Handicap result per line, [home, draw, visitor] once the start is counted. */
  handicap?: Record<HandicapLine, Trio>
  /** Mix bets ("1 ve Üst 2.5", "1 ve KG Var"), missing from files before 2026-12-06. */
  result_goals?: Record<MixLine, MixGoals>
  result_btts?: MixBtts
}

/** Decimal odds. 1.00 or less means the bet is not offered. */
export interface Odds {
  ft: Trio
  ht: Trio
  '2h': Trio
  htft: Record<HtFt, number>
  over: Record<GoalLine, number>
  under: Record<GoalLine, number>
  range: Record<GoalRange, number>
  score: number[][]
  /** [yes, no]. */
  btts?: [number, number]
  home_goals?: { over: Record<TeamLine, number>; under: Record<TeamLine, number> }
  away_goals?: { over: Record<TeamLine, number>; under: Record<TeamLine, number> }
  handicap?: Record<HandicapLine, Trio>
  /** Mix bets ("1 ve Üst 2.5", "1 ve KG Var"), missing from files before 2026-12-06. */
  result_goals?: Record<MixLine, MixGoals>
  result_btts?: MixBtts
}

/** How often each outcome happened in the league's previous three seasons, 0 to 1: what any match there starts from. */
export interface Usual {
  /** e.g. "2023–24 to 2025–26". */
  seasons: string
  matches: number
  ft: Trio
  ht: Trio
  '2h': Trio
  htft: Record<HtFt, number>
  over: Record<GoalLine, number>
  range: Record<GoalRange, number>
  /** Exact scores, home goals by row and visitor goals by column, 0 to 4 (missing from older files). */
  score?: number[][]
  btts?: number
  home_goals?: Record<TeamLine, number>
  away_goals?: Record<TeamLine, number>
  handicap?: Record<HandicapLine, Trio>
  /** Mix bets ("1 ve Üst 2.5", "1 ve KG Var"), missing from files before 2026-12-06. */
  result_goals?: Record<MixLine, MixGoals>
  result_btts?: MixBtts
}

/** Goals as [home, visitor]. */
export type Score = [number, number]

/**
 * What our chances rest on, so the card can say why in plain words. Ranks are 1 = best of `clubs`, from the same
 * ratings the chances come from. `steps` holds every bet's chance for two average clubs of this league, then with only
 * the home side's goals ours (home attack v away defence), then only the away side's.
 */
export interface Why {
  /** The league's share of goals before the break, home and visitor. */
  first_half_share: [number, number]
  attack_rank?: [number, number]
  defence_rank?: [number, number]
  clubs?: number
  goals_if_average?: [number, number]
  steps?: { average: Chances; home_goals: Chances; away_goals: Chances }
}

/** A side of a match: whose card, whose penalty. */
export type Team = 'home' | 'away'

/**
 * What happened in a played match, measured (API-Football, filled in by the odds job after the final whistle). It
 * explains a lost call and never feeds one. Expected goals and shots on target are [home, visitor] when known.
 */
export interface MatchFacts {
  xg?: [number, number]
  shots_on?: [number, number]
  /** Red cards (a second yellow included): the minute as the match clock shows it ("90+3") and whose card. */
  reds: { min: string; side: Team }[]
  /** Penalties: whose kick, and whether it went in. */
  pens: { min: string; side: Team; scored: boolean }[]
}

export interface Match {
  id: string
  league: string
  /** The league's country, e.g. "Portugal" for the Primeira Liga. Missing from older files. */
  country?: string
  date: string
  kickoff_istanbul: string
  home: Club
  away: Club
  goals_expected: [number, number]
  ours: Chances
  /** iddaa's prices for the same bets, from the same run as `ours`. */
  odds: Odds
  /** The league's usual rates. A match without them gets no call. */
  usual?: Usual
  result?: { ft: Score; ht: Score }
  /**
   * The answer as the odds job stamped it at its last run before kickoff (bet keys from `betsOf`). Once the match
   * kicks off the stamp never changes, whatever later rules or data say: the site shows what it said before the game.
   */
  call?: StampedCall
  /** A match frozen before stamps existed: the records its last file before kickoff had, for its one stamp. */
  judged_with?: Partial<
    Pick<MatchdayData, 'record_said_vs_happened_2021_26' | 'bold_record_2021_26' | 'why_not_record_2014_26' | 'plot_twist_record_2014_26'>
  >
  why?: Why
  form?: Form
  /** What happened in the match, measured; played matches only, once the odds job has it. */
  facts?: MatchFacts
  /** Live data only: iddaa's event id, the kickoff in UTC, and when this match's line was run. */
  event_id?: number
  kickoff_utc?: string
  lines_as_of?: string
}

/** A match's answer by bet key, frozen at kickoff. `at` is the run that stamped it. */
export interface StampedCall {
  call: string | null
  why_not: string | null
  /** Missing on stamps made before plot twists (2026-12-06): those matches show none. */
  plot_twist?: string | null
  nearest: string | null
  short: boolean
  at: string
}

/** One band of the record: when we said about `said`%, it happened `happened`% of the time. */
export interface RecordRow {
  bet: string
  outcome: string
  /** "lo-hi%", lo inclusive, hi exclusive (the top band takes 100). */
  band: string
  matches: number
  said: number
  happened: number
  gap: number
}

/**
 * The blind record of our bold beliefs: bets we gave `times` their usual rate ("1.3-1.6", "1.6-2", "2+"), and how
 * often they happened. Percent, 0 to 100.
 */
export interface BoldRow {
  /** The bet's key on the site, e.g. "result-0", "goals-u2.5", "htft-1/1". */
  bet: string
  times: string
  matches: number
  usual: number
  said: number
  happened: number
}

/**
 * How "why not" beliefs did: usually-rare bets we gave 12-25% and at least 1.3 times their usual rate, in the
 * blind seasons (2021-26) and the older seasons (2014-21). Percent, 0 to 100.
 */
export interface WhyNotRow extends BoldRow {
  older_matches: number
  older_said: number | null
  older_happened: number | null
}

/** One era of the plot twist record. Percent, 0 to 100; `low`-`high` is a 90% range, `scrambled` the same rule on
 * results shuffled within each season (the signal must vanish there). */
export interface PlotTwistEra {
  matches: number
  landed: number
  usual: number
  said: number
  happened: number
  low: number
  high: number
  scrambled: number
  by_bet: Record<string, number>
}

/**
 * How plot twists did: per match the half-time/full-time reversal (1/2, 2/1) we gave the most times its usual rate,
 * at least `floor` and `times` its usual rate. Blind (2021-26) and older (2014-21), on the chances the site shows.
 */
export interface PlotTwistRecord {
  seasons: string
  older_seasons: string
  bets: string[]
  floor: number
  times: number
  /** The leagues the record is about (ids, e.g. "eng-1"). */
  leagues?: string[]
  /** The same leagues as the matches name them: the only ones a plot twist shows in. Missing from older files: none then. */
  league_names?: string[]
  blind: PlotTwistEra
  older: PlotTwistEra
}

/** A line a club can still play for: the title, a European place, staying up. */
export type Stake = 'title' | 'europe' | 'safety'

/** One club's row in its league table, before the day. */
export interface TableRow {
  pos: number
  club: Club
  played: number
  won: number
  drawn: number
  lost: number
  for: number
  against: number
  points: number
  /** League games left. */
  left: number
  /** The lines still open to it; empty = nothing left to play for. */
  open: Stake[]
}

/** A league's table before the day (context only, never an input to our chances). */
export interface LeagueTable {
  upTo: string
  season: string
  /** Places: 1 for the title, the top `europe` reach Europe, the bottom `drop` go down. Missing where a league splits. */
  zones: { title?: number; europe?: number; drop?: number }
  rows: TableRow[]
}

export interface MatchdayData {
  /** When the file was written, ISO 8601 (live data only). */
  generated_at?: string
  /** When our lines were last run, ISO 8601. */
  lines_as_of: string
  /** Who the odds are from, named on screen (in Turkey: iddaa only). */
  odds_source: string
  /** True while the odds are made up for the sample day, not recorded. */
  odds_are_illustrative?: boolean
  /** The seasons the record covers, e.g. "2021–22 to 2025–26". */
  record_seasons: string
  /** How many matches the record covers. */
  record_matches: number
  matches: Match[]
  record_said_vs_happened_2021_26: RecordRow[]
  /** Each league's table, by the league's name as matches carry it. Missing from older files. */
  tables?: Record<string, LeagueTable>
  /** Missing from older files: then no match gets a call. */
  bold_record_2021_26?: BoldRow[]
  /** Missing from older files: then no match gets a "why not". */
  why_not_record_2014_26?: WhyNotRow[]
  /**
   * A cup's own bold record, by the league's name as matches carry it (the Champions League, every season pooled).
   * Where it has a row for a kind, that row decides the kind in that cup; other kinds read the leagues' record.
   */
  cup_bold_records?: Record<string, BoldRow[]>
  /** How plot twists did, blind and older. Files before 2026-12-06 have none: then no match shows a plot twist. */
  plot_twist_record_2014_26?: PlotTwistRecord
  /** The day's Kupons and every frozen one before them (the odds job keeps them all, for the record). */
  kupons?: Kupon[]
  /** Each matchday's said vs happened, by day (Istanbul date): written by the odds job, kept after the day leaves. */
  scorecards?: Record<string, DayScorecard>
  /** How Kupons made by today's rule did in the replay of every past matchday. */
  kupon_record_2014_26?: KuponReplayRow[]
  /**
   * Leagues shown with our chances only, by the league's name as matches carry it: their matches get no Solid, why not,
   * plot twist or Kupon leg (the Championship since 2026-12-12). Missing from older files: every league gets calls.
   */
  no_call_leagues?: string[]
}

/** Kupons replayed on past matchdays: blind (2021-26) or older (2014-21) seasons. Percent, 0 to 100. */
export interface KuponReplayRow {
  target: number
  era: 'blind' | 'older'
  seasons: string
  slips: number
  landed: number
  said: number
  happened: number
  /** Seasons where happened came out at or above said, of `of`. */
  seasons_held: number
  of: number
}
