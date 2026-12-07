/**
 * Noticing an alert while looking elsewhere: the browser tab's title names the newest open alert, and a polite
 * announcement says each alert as it fires and as it settles. Pure, so it is tested without a page.
 */
import { alertWords, minuteWords, pct, type LiveDay } from './live'
import type { Alert } from './watch'

export type Names = ReadonlyMap<string, readonly [string, string]>

interface Found {
  id: string
  alert: Alert
}

const all = (day: LiveDay | null): Found[] =>
  day ? Object.values(day.matches).flatMap((m) => m.alerts.map((alert) => ({ id: m.id, alert }))) : []

/** Open alerts, newest first. */
export function openAlerts(day: LiveDay | null): Found[] {
  return all(day)
    .filter((f) => f.alert.outcome === 'open')
    .sort((a, b) => b.alert.at.localeCompare(a.alert.at))
}

const nameOf = (id: string, names: Names) => {
  const n = names.get(id)
  return n ? `${n[0]} v ${n[1]}` : id
}

/** "⚽ 84% Rennes v Brest · Our Call" for the newest open alert ("🏆 44% Beşiktaş to win"), else the page's own title. */
export function titleOf(day: LiveDay | null, names: Names, base: string): string {
  const top = openAlerts(day)[0]
  if (!top) return base
  const { alert, id } = top
  if (alert.target === 'win') {
    const team = names.get(id)?.[alert.side === 'away' ? 1 : 0] ?? nameOf(id, names)
    return `🏆 ${pct(alert.said)}% ${team} to win · ${base}`
  }
  const half = alert.target === 'ht' || alert.minute <= 45 ? 1 : 2
  return `⚽ ${minuteWords(alert.minute, half)} ${nameOf(id, names)} ${pct(alert.said)}% · ${base}`
}

/** Each alert's state, to tell a new firing or a settling from one already said. */
export const alertKeys = (day: LiveDay | null): Map<string, string> =>
  new Map(all(day).map((f) => [`${f.id}|${f.alert.rule}`, f.alert.outcome]))

/** What changed since `seen`, in words: alerts that fired or settled. Empty when nothing did. */
export function newsSince(seen: ReadonlyMap<string, string>, day: LiveDay | null, names: Names): string {
  return all(day)
    .filter((f) => seen.get(`${f.id}|${f.alert.rule}`) !== f.alert.outcome)
    .map((f) => `Goal watch, ${nameOf(f.id, names)}: ${alertWords(f.alert, names.get(f.id))}.`)
    .join(' ')
}
