import { describe, expect, it } from 'vitest'
import sample from '../data/sample-matchday.json'
import { landed } from './bets'
import type { MatchdayData, Score } from './football'
import { scorecardOf, writeScorecards } from './scorecard'
import { viewsOf } from './views'

const NOW = Date.parse('2026-12-07T06:00:00Z')

/** The sample with a score on every match: the home side wins 2-1 after leading 1-0 at half time. */
const played = () => {
  const data = structuredClone(sample) as unknown as MatchdayData
  for (const m of data.matches) m.result = { ft: [2, 1] as Score, ht: [1, 0] as Score }
  return data
}

describe('a day scorecard', () => {
  it('counts each answer the site froze, with what we said and what landed', () => {
    const data = played()
    const views = [...viewsOf(data).values()]
    const day = data.matches[0].date
    const card = scorecardOf(views, [], day, NOW, 'at')
    const today = views.filter((v) => v.match.date === day)
    const solids = today.filter((v) => v.answer.call)
    expect(card.matches).toBe(today.length)
    expect(card.played).toBe(today.length)
    expect(card.solids.shown).toBe(solids.length)
    expect(card.solids.landed).toBe(solids.filter((v) => landed(v.answer.call!.kind, v.match.result!)).length)
    expect(card.solids.said).toBeCloseTo(solids.reduce((s, v) => s + v.answer.call!.ours, 0), 2)
    expect(card.noCalls.shown).toBe(today.length - solids.length)
    expect(card.whyNots.shown).toBe(today.filter((v) => v.answer.whyNot).length)
    expect(card.leagues.reduce((s, l) => s + l.solids.shown, 0)).toBe(solids.length)
    expect(card.lost).toHaveLength(card.solids.shown - card.solids.landed)
    expect(card.goals.scored).toBe(3 * today.length)
  })

  it('leaves matches without a score out, and names each lost Solid with its facts', () => {
    const data = played()
    const views = viewsOf(data)
    const called = [...views.values()].filter((v) => v.answer.call)
    const [lose, unplayed] = called
    // a score the call misses: flip the result's side for a result call, else a 0-0
    lose.match.result = { ft: [0, 0], ht: [0, 0] }
    if (landed(lose.answer.call!.kind, lose.match.result)) lose.match.result = { ft: [0, 3], ht: [0, 2] }
    lose.match.facts = { xg: [1.2, 0.4], shots_on: [6, 1], reds: [{ min: '33', side: 'home' }], pens: [] }
    delete unplayed.match.result
    const day = lose.match.date
    const card = scorecardOf(views.values(), [], day, NOW, 'at')
    expect(card.played).toBe(card.matches - (unplayed.match.date === day ? 1 : 0))
    const named = card.lost.find((l) => l.match === lose.match.id)!
    expect(named.facts?.reds).toEqual([{ min: '33', side: 'home' }])
    expect(named.key).toBe(lose.answer.call!.key)
  })

  it('keeps the days that left the file and rewrites the ones still in it', () => {
    const data = played()
    const day = data.matches[0].date
    data.scorecards = { '2026-01-01': { day: '2026-01-01' } as never, [day]: { day } as never }
    const days = writeScorecards(data, NOW)
    expect(days).toContain(day)
    expect(data.scorecards['2026-01-01']).toEqual({ day: '2026-01-01' })
    expect(data.scorecards[day].solids).toBeDefined()
    expect(data.scorecards[day].at).toBe(new Date(NOW).toISOString())
  })

  it('writes nothing for a day with no played match', () => {
    const data = structuredClone(sample) as unknown as MatchdayData
    for (const m of data.matches) delete m.result
    expect(writeScorecards(data, NOW)).toEqual([])
    expect(data.scorecards).toEqual({})
  })
})
