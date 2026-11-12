import { describe, expect, it } from 'vitest'
import sample from '../data/sample-matchday.json'
import type { MatchdayData } from './football'
import { stampCalls, stampOf, viewsOf } from './views'

/** The sample with its morning stamps taken off, so each test starts from a file nobody has judged yet. */
const fresh = () => {
  const data = structuredClone(sample) as unknown as MatchdayData
  for (const m of data.matches) delete m.call
  return data
}

describe('calls frozen at kickoff', () => {
  it('stamps every unstamped match with the answer judged now', () => {
    const data = fresh()
    const judged = viewsOf(data)
    expect(stampCalls(data)).toBe(data.matches.length)
    for (const m of data.matches) {
      const answer = judged.get(m.id)!.answer
      expect(m.call).toEqual(stampOf(answer, data.generated_at ?? data.lines_as_of))
    }
  })

  it('leaves a stamped match as it was: a later run never re-judges it', () => {
    const data = fresh()
    const called = data.matches.find((m) => viewsOf(data).get(m.id)!.answer.call)!
    const stamp = { call: null, why_not: null, nearest: 'result-1', short: false, at: '2026-12-04T16:50:00+00:00' }
    called.call = { ...stamp }
    expect(stampCalls(data)).toBe(data.matches.length - 1)
    expect(called.call).toEqual(stamp)
  })

  it('shows the stamped answer, not the one today’s rules give', () => {
    const data = fresh()
    const called = data.matches.find((m) => viewsOf(data).get(m.id)!.answer.call)!
    called.call = { call: null, why_not: null, nearest: 'result-1', short: false, at: '2026-12-04T16:50:00+00:00' }
    const answer = viewsOf(data).get(called.id)!.answer
    expect(answer.call).toBeNull()
    expect(answer.whyNot).toBeNull()
    expect(answer.nearest?.key).toBe('result-1')
  })

  it('judges the match again only when a stamped bet is gone from the file', () => {
    const data = fresh()
    const m = data.matches[0]
    const now = viewsOf(data).get(m.id)!.answer
    m.call = { call: 'no-such-bet', why_not: null, nearest: null, short: false, at: '2026-12-04T16:50:00+00:00' }
    expect(viewsOf(data).get(m.id)!.answer).toEqual(now)
  })

  it('stamps a match frozen before stamps existed with the records of its own file, then drops them', () => {
    const data = fresh()
    const called = data.matches.find((m) => viewsOf(data).get(m.id)!.answer.call)!
    called.judged_with = { record_said_vs_happened_2021_26: data.record_said_vs_happened_2021_26 }
    stampCalls(data)
    expect(called.call?.call).toBeNull() // no bold record in that file yet: no call
    expect(called.judged_with).toBeUndefined()
  })
})
