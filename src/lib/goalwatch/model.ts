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
/** Which alert rule fired: half time, full time, or the late full-time rule. */
export type Rule = 'ht' | 'ft' | 'late'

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
}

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
}

export const SHRINK: Readonly<Record<Target, number>> = { ht: 1, ft: 0.75 }

/** The fixed alert rules, set before the pilot (6 Dec 2026). Ours is the raw chance, before the shrink. */
export const RULES = {
  ht: { from: 15, to: 35, ours: 0.6, gap: 0.08 },
  ft: { from: 46, to: 80, ours: 0.65, gap: 0.08 },
  late: { from: 71, to: 85, ours: 0.5, gap: 0.1 },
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
  if (a === null || b === null) return a ?? b
  return hi === lo ? a : a + ((b - a) * (t - lo)) / (hi - lo)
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
