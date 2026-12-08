/**
 * Goal watch: the chance of at least one more goal before half time or full time, while a match is live, against the
 * usual chance for the same league, minute and score. The numbers come from goal-watch-model.json, fitted on 11 top
 * flights 2016-26 and checked blind season by season (2021-22 to 2025-26) before any alert was shown.
 *
 * ours   = 1 - exp(-goals still expected x state factor). Goals still expected = the match's pre-match goals
 *          (home + away) x the share of a match's goals that usually come after this minute.
 * usual  = how often another goal came in that league from this minute and score (pooled leagues when thin).
 * said   = what we show: usual + shrink x (ours - usual). Full time keeps 3/4 of the lift, which is what landed blind.
 */

export type Target = 'ht' | 'ft'
/** What an alert is about: a goal by half time or full time, who wins from here, or a goal in the next 10 minutes. */
export type AlertKind = Target | 'win' | 'n10'
/** Which alert rule fired: half time, full time, the late full-time rule, who wins, the next 10 minutes. */
export type Rule = 'ht' | 'ft' | 'late' | 'win' | 'n10'

export interface GoalModel {
  /** Share of a match's goals that come in the first half. */
  s1: number
  /** Share of a half's goals still to come after minute t (first half 0-45, second half 45-90). */
  L1: Record<string, number>
  L2: Record<string, number>
  /** State factor by "target|period|state". */
  k: Record<string, number>
  /** "league|target|minute|state" -> [rate, matches]. */
  usual: Record<string, [number, number]>
  /** "target|minute|state" -> [rate, matches], all leagues together. */
  usual_all: Record<string, [number, number]>
  HT_T: number[]
  FT_T: number[]
  /** Share of a match's goals scored by minute t (0-100; first-half stoppage counts at 46, second-half at 91). */
  F: Record<string, number>
  /** Minutes the next-10 rule reads (no window across half time). */
  N10_T: number[]
  /** Next 10 minutes: factor by "period|state". */
  kC: Record<string, number>
  /** Who wins: each side's goal-rate factor by "period|its own lead (-2..2)". */
  kh: Record<string, number>
  ka: Record<string, number>
  /** "league|minute|state" -> [rate of a goal in the next 10 minutes, matches]; "minute|state" -> rate, all leagues. */
  u10: Record<string, [number, number]>
  u10_all: Record<string, number>
  /** "league|minute|home lead (-2..2)" -> [home win, draw, away win, matches]; "minute|lead" -> [h, d, a]. */
  uwin: Record<string, [number, number, number, number]>
  uwin_all: Record<string, [number, number, number]>
}

/** The European cups' code: no table of their own, see CUP_FT_SHIFT. */
export const CUP = 'cup'

/** The leagues the model knows, by the name the matchday file gives them. */
export const LEAGUE: Readonly<Record<string, string>> = {
  'Premier League': 'eng-1',
  'La Liga': 'esp-1',
  'Serie A': 'ita-1',
  Bundesliga: 'ger-1',
  'Süper Lig': 'tur-1',
  'Super Lig': 'tur-1',
  'Ligue 1': 'fra-1',
  Eredivisie: 'ned-1',
  'Primeira Liga': 'por-1',
  'Pro League': 'bel-1',
  'Belgian Pro League': 'bel-1',
  'Scottish Premiership': 'sco-1',
  Premiership: 'sco-1',
  'Greek Super League': 'gre-1',
  'Super League': 'gre-1',
  'Champions League': CUP,
  'UEFA Champions League': CUP,
  'Europa League': CUP,
  'UEFA Europa League': CUP,
  'Conference League': CUP,
  'UEFA Conference League': CUP,
}

/**
 * The European cups (Champions League, Europa League, Conference League), checked blind on their own matches:
 * - full time and late, on seasons no earlier test had read (CL + Europa League 2016-21): said 82% and 60%, happened
 *   82% and 60%, usual 75% and 50%; shuffled lines hit less (77%, 45%).
 * - who wins from here, all cup seasons 2016-26: better than usual in 10 of 10; alerts said 50%, happened 52%, usual 31%.
 * Half time (failed 2021-26) and the next 10 minutes (said 37%, happened 31%) stay off. Their goal usual is the top
 * flights' table moved by one shift on the log-odds scale, fitted on the cups 2021-26 (they score a little more).
 */
export const CUP_FT_SHIFT = 0.04

export const SHRINK: Readonly<Record<Target, number>> = { ht: 1, ft: 0.75 }

/** The fixed alert rules, set before the pilot (6 Dec 2026). Ours is the raw chance, before the shrink. */
export const RULES = {
  ht: { from: 15, to: 35, ours: 0.6, gap: 0.08 },
  ft: { from: 46, to: 80, ours: 0.65, gap: 0.08 },
  late: { from: 71, to: 85, ours: 0.5, gap: 0.1 },
  /** The side not ahead to win from here (blind 2021-26: said 49%, happened 54%, usual 31%). */
  win: { from: 46, to: 80, ours: 0.4, gap: 0.08 },
  /** A goal in the next 10 minutes (blind 2021-26: said 36.5%, happened 35.9%, usual 26.2%). */
  n10: { from: 10, to: 80, ours: 0.35, gap: 0.08 },
} as const

export function ruleMet(target: Target, minute: number, ours: number, usual: number): Rule | null {
  const gap = ours - usual
  const ok = (r: { from: number; to: number; ours: number; gap: number }) =>
    minute >= r.from && minute <= r.to && ours >= r.ours && gap >= r.gap
  if (target === 'ht') return ok(RULES.ht) ? 'ht' : null
  if (ok(RULES.ft)) return 'ft'
  return ok(RULES.late) ? 'late' : null
}

/** The score state the model keys on: 0-0, level, one ahead, two or more ahead, plus a red card. */
export function stateOf(home: number, away: number, reds: number): string {
  const d = Math.abs(home - away)
  const s = home + away === 0 ? '0-0' : d === 0 ? 'level' : d === 1 ? 'by1' : 'by2+'
  return reds ? `${s}+red` : s
}

export function periodOf(t: number): string {
  return t <= 30 ? '0-30' : t <= 45 ? '31-45' : t <= 60 ? '46-60' : t <= 75 ? '61-75' : '76+'
}

/** The usual chance, read at the grid's minutes around t and drawn straight between them. Null when unknown. */
export function usualChance(m: GoalModel, league: string, target: Target, t: number, state: string): number | null {
  const grid = target === 'ht' ? m.HT_T : m.FT_T
  const at = (tt: number): number | null => {
    const own = m.usual[`${league}|${target}|${tt}|${state}`]
    if (own && own[1] >= 30) return own[0]
    const all = m.usual_all[`${target}|${tt}|${state}`] ?? m.usual_all[`${target}|${tt}|${state.replace('+red', '')}`]
    return all ? all[0] : null
  }
  const lo = Math.max(...grid.filter((x) => x <= t), grid[0])
  const hi = Math.min(...grid.filter((x) => x >= t), grid[grid.length - 1])
  const a = at(lo)
  const b = at(hi)
  const p = a === null || b === null ? (a ?? b) : hi === lo ? a : a + ((b - a) * (t - lo)) / (hi - lo)
  if (p === null || league !== CUP) return p
  if (target === 'ht') return null // the cups have no half-time watch
  const z = Math.log(p / (1 - p)) + CUP_FT_SHIFT
  return 1 / (1 + Math.exp(-z))
}

/** Our raw chance of at least one more goal before the target whistle. */
export function ourChance(m: GoalModel, lam: number, mu: number, target: Target, t: number, state: string): number {
  const goals = lam + mu
  const l1 = m.L1[String(Math.min(t, 45))] ?? 0
  const l2 = m.L2[String(Math.max(Math.min(t, 90), 45))] ?? 0
  const still =
    target === 'ht' ? goals * m.s1 * l1 : t <= 45 ? goals * m.s1 * l1 + goals * (1 - m.s1) : goals * (1 - m.s1) * l2
  const period = periodOf(t)
  const k = m.k[`${target}|${period}|${state}`] ?? m.k[`${target}|${period}|${state.replace('+red', '')}`] ?? 1
  return 1 - Math.exp(-still * k)
}

export interface Chance {
  /** Raw model chance (the rule reads this). */
  ours: number
  /** What we show. */
  said: number
  usual: number
}

export function chanceAt(
  m: GoalModel,
  league: string,
  lam: number,
  mu: number,
  target: Target,
  t: number,
  state: string,
): Chance | null {
  const usual = usualChance(m, league, target, t, state)
  if (usual === null) return null
  const ours = ourChance(m, lam, mu, target, t, state)
  return { ours, usual, said: usual + SHRINK[target] * (ours - usual) }
}

const clampLead = (d: number) => Math.max(-2, Math.min(2, d))
const shareBy = (m: GoalModel, t: number) => m.F[String(Math.max(0, Math.min(100, Math.round(t))))] ?? 1

/** Straight between the grid minutes around t, from a reader that may not know a minute. */
function between<T extends number[]>(grid: number[], t: number, at: (g: number) => T | null): T | null {
  const lo = Math.max(...grid.filter((x) => x <= t), grid[0])
  const hi = Math.min(...grid.filter((x) => x >= t), grid[grid.length - 1])
  const a = at(lo)
  const b = at(hi)
  if (!a || !b) return a ?? b
  if (hi === lo) return a
  return a.map((v, i) => v + ((b[i] - v) * (t - lo)) / (hi - lo)) as T
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800]
const poisson = (L: number) => FACT.map((f, k) => (Math.exp(-L) * L ** k) / f)

export interface WinChance {
  /** Home win, draw, away win from here. */
  ours: [number, number, number]
  usual: [number, number, number]
}

/** Who wins from minute t at h-a: each side's goals still to come, from its own pre-match goals and its lead. */
export function winAt(
  m: GoalModel,
  league: string,
  lam: number,
  mu: number,
  t: number,
  h: number,
  a: number,
): WinChance | null {
  const period = periodOf(t)
  const lead = clampLead(h - a)
  const usual = between(m.FT_T, t, (g) => {
    const own = m.uwin[`${league}|${g}|${lead}`]
    if (own && own[3] >= 30) return [own[0], own[1], own[2]] as [number, number, number]
    const all = m.uwin_all[`${g}|${lead}`]
    return all ? ([...all] as [number, number, number]) : null
  })
  if (!usual) return null
  const rest = 1 - shareBy(m, t)
  const ph = poisson(lam * rest * (m.kh[`${period}|${lead}`] ?? 1))
  const pa = poisson(mu * rest * (m.ka[`${period}|${-lead}`] ?? 1))
  const ours: [number, number, number] = [0, 0, 0]
  for (let x = 0; x < ph.length; x++)
    for (let y = 0; y < pa.length; y++) {
      const d = h + x - (a + y)
      ours[d > 0 ? 0 : d === 0 ? 1 : 2] += ph[x] * pa[y]
    }
  const sum = ours[0] + ours[1] + ours[2]
  return { ours: ours.map((v) => v / sum) as [number, number, number], usual }
}

/** A goal in the next 10 minutes, from minute t (first half to 35', second half 46-80'; never across the break). */
export function next10At(
  m: GoalModel,
  league: string,
  lam: number,
  mu: number,
  t: number,
  state: string,
): { ours: number; usual: number } | null {
  if (!((t >= 10 && t <= 35) || (t >= 46 && t <= 80))) return null
  const grid = m.N10_T.filter((g) => (t <= 45 ? g <= 45 : g > 45))
  const usual = between(grid, t, (g) => {
    const own = m.u10[`${league}|${g}|${state}`]
    if (own && own[1] >= 30) return [own[0]]
    const all = m.u10_all[`${g}|${state}`] ?? m.u10_all[`${g}|${state.replace('+red', '')}`]
    return all === undefined ? null : [all]
  })
  if (!usual) return null
  const k = m.kC[`${periodOf(t)}|${state}`] ?? m.kC[`${periodOf(t)}|${state.replace('+red', '')}`] ?? 1
  const goals = (lam + mu) * (shareBy(m, t + 10) - shareBy(m, t))
  return { ours: 1 - Math.exp(-goals * k), usual: usual[0] }
}
