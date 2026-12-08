import type { Rule } from './model'

/**
 * Each alert rule in the blind test (11 top flights, 2021-22 to 2025-26, walk-forward: every season judged on a model
 * that never saw it), first firing per match: what we said, what happened and the usual for those moments, in %.
 * Sources: /mnt/project-files/goal-watch/rules_out.txt (ht, ft, late) and blind-more/real_out.txt (win, n10).
 */
export const BLIND: Record<Rule, { name: string; said: number; happened: number; usual: number; alerts: number }> = {
  ht: { name: 'Goal by half time', said: 68.4, happened: 67.6, usual: 57.5, alerts: 1576 },
  ft: { name: 'Goal by full time', said: 77.0, happened: 77.2, usual: 69.4, alerts: 2490 },
  late: { name: 'Late goal by full time', said: 54.9, happened: 54.4, usual: 45.1, alerts: 1104 },
  win: { name: 'To win from here', said: 49.2, happened: 53.5, usual: 31.3, alerts: 2440 },
  n10: { name: 'Goal in the next 10 minutes', said: 36.5, happened: 35.9, usual: 26.2, alerts: 836 },
}

/** The order the Record shows them in: the goal alerts by when they settle, then who wins. */
export const RULE_ORDER: readonly Rule[] = ['ht', 'ft', 'late', 'n10', 'win']

export const BLIND_SEASONS = '2021–26'

/** The European cups' own blind checks (CL thread's lines; /mnt/project-files/goal-watch/cl/PLAN.md v4, v5). */
export const BLIND_CUPS: Partial<Record<Rule, { said: number; happened: number; usual: number; alerts: number }>> = {
  ft: { said: 81.6, happened: 82.3, usual: 74.5, alerts: 192 },
  late: { said: 59.6, happened: 60.2, usual: 50.0, alerts: 93 },
  win: { said: 50.3, happened: 51.7, usual: 30.9, alerts: 750 },
}
