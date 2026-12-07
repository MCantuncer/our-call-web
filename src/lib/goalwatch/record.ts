/**
 * The goal watch's own record on the site: every alert that settled, as /api/goal-watch-record answers it, summed per
 * rule into "said X%, happened Y%" beside the blind test.
 */
import { useEffect, useState } from 'react'
import type { Rule } from './model'
import type { Alert } from './watch'

export interface RecordEntry extends Alert {
  id: string
  league: string
  kickoffUtc: string
  names?: [string, string]
}

export interface RuleLive {
  alerts: number
  said: number
  happened: number
  usual: number
}

/** Each rule's settled alerts on the site, in %; rules with none are left out. */
export function liveByRule(entries: readonly RecordEntry[]): Partial<Record<Rule, RuleLive>> {
  const out: Partial<Record<Rule, RuleLive>> = {}
  for (const rule of ['ht', 'ft', 'late', 'win', 'n10'] as const) {
    const mine = entries.filter((e) => e.rule === rule && e.outcome !== 'open')
    if (!mine.length) continue
    const mean = (f: (e: RecordEntry) => number) => (100 * mine.reduce((s, e) => s + f(e), 0)) / mine.length
    out[rule] = {
      alerts: mine.length,
      said: mean((e) => e.said),
      happened: mean((e) => (e.outcome === 'landed' ? 1 : 0)),
      usual: mean((e) => e.usual),
    }
  }
  return out
}

/** Settled alerts, newest first (by kickoff, then the minute it fired). */
export function newestFirst(entries: readonly RecordEntry[]): RecordEntry[] {
  return entries
    .filter((e) => e.outcome !== 'open')
    .sort((a, b) => b.kickoffUtc.localeCompare(a.kickoffUtc) || b.at.localeCompare(a.at))
}

/** "Rennes v Brest" from the entry's names, else from its id ("rennes-brest"). */
export function matchName(e: RecordEntry): string {
  if (e.names) return `${e.names[0]} v ${e.names[1]}`
  const words = e.id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1))
  const half = Math.ceil(words.length / 2)
  return `${words.slice(0, half).join(' ')} v ${words.slice(half).join(' ')}`
}

/** The site's settled alerts, read once when the Record opens; null while loading or when it can't be read. */
export function useGoalWatchRecord(): RecordEntry[] | null {
  const [entries, setEntries] = useState<RecordEntry[] | null>(null)
  useEffect(() => {
    let stop = false
    fetch('/api/goal-watch-record')
      .then((res) => (res.ok ? (res.json() as Promise<{ alerts?: RecordEntry[] }>) : null))
      .then((data) => {
        if (!stop && data && Array.isArray(data.alerts)) setEntries(data.alerts)
      })
      .catch(() => {})
    return () => {
      stop = true
    }
  }, [])
  return entries
}
