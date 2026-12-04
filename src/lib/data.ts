import { useCallback, useEffect, useState } from 'react'
import type { MatchdayData } from './football'

/** The odds job's file, served by our own function (api/matchday.ts) from Vercel's cache. */
export const DATA_URL = '/api/matchday'

/** The sample in development and in the UI checks (VITE_DATA=sample); the live file everywhere else. */
export const USES_SAMPLE = import.meta.env.VITE_DATA ? import.meta.env.VITE_DATA === 'sample' : import.meta.env.DEV

export type DataState =
  | { status: 'loading' }
  /** `fixedNow`: the sample's own clock; live data runs on the real one. */
  | { status: 'ready'; data: MatchdayData; fixedNow: number | null }
  | { status: 'unavailable' }

/** Just enough of the shape to trust the rest: a broken file shows "Lines unavailable", never a blank page. */
export function isMatchday(x: unknown): x is MatchdayData {
  if (!x || typeof x !== 'object') return false
  const d = x as Partial<MatchdayData>
  return (
    typeof d.lines_as_of === 'string' &&
    !Number.isNaN(Date.parse(d.lines_as_of)) &&
    typeof d.odds_source === 'string' &&
    Array.isArray(d.matches) &&
    Array.isArray(d.record_said_vs_happened_2021_26) &&
    d.matches.every((m) => m && typeof m.id === 'string' && m.ours && m.odds && m.home && m.away)
  )
}

export async function loadMatchday(
  signal?: AbortSignal,
  sample = USES_SAMPLE,
): Promise<{ data: MatchdayData; fixedNow: number | null }> {
  if (sample) {
    // Loaded on demand, so the live site never ships the sample.
    const { SAMPLE, SAMPLE_NOW } = await import('./sample')
    return { data: SAMPLE, fixedNow: SAMPLE_NOW }
  }
  const res = await fetch(DATA_URL, { signal, headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`matchday: ${res.status}`)
  const data: unknown = await res.json()
  if (!isMatchday(data)) throw new Error('matchday: unexpected shape')
  return { data, fixedNow: null }
}

/** The day's data, loaded once; `retry` loads it again after a failure. */
export function useMatchday(): [DataState, () => void] {
  const [state, setState] = useState<DataState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const ctl = new AbortController()
    loadMatchday(ctl.signal).then(
      (got) => setState({ status: 'ready', ...got }),
      () => {
        if (!ctl.signal.aborted) setState({ status: 'unavailable' })
      },
    )
    return () => ctl.abort()
  }, [attempt])
  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])
  return [state, retry]
}

/** The real clock, a tick a minute (the Now line moves with it). */
export function useClock(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [enabled])
  return now
}
