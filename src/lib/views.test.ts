import { describe, expect, it } from 'vitest'
import sample from '../data/sample-matchday.json'
import type { MatchdayData, PlotTwistRecord } from './football'
import { kuponBet } from './kupons'
import { stampCalls, stampOf, viewsOf } from './views'

const TWISTS: PlotTwistRecord = {
  seasons: '2021–22 to 2025–26',
  older_seasons: '2014–15 to 2020–21',
  bets: ['htft-1/2', 'htft-2/1'],
  floor: 0.044,
  times: 1.7,
  leagues: ['esp-1'],
  league_names: ['La Liga'],
  blind: { matches: 215, landed: 13, usual: 2.4, said: 4.9, happened: 6, low: 3.3, high: 8.8, scrambled: 2.8, by_bet: {} },
  older: { matches: 446, landed: 21, usual: 2.2, said: 4.7, happened: 4.7, low: 3.1, high: 6.3, scrambled: 2.9, by_bet: {} },
}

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

  it('stamps the plot twist and shows it back from the stamp', () => {
    const data = fresh()
    data.plot_twist_record_2014_26 = TWISTS
    const m = data.matches[0]
    m.usual!.htft = { ...m.usual!.htft, '2/1': 0.02 }
    m.ours.htft = { ...m.ours.htft, '2/1': 0.05 }
    m.odds.htft = { ...m.odds.htft, '2/1': 23 }
    stampCalls(data)
    expect(m.call?.plot_twist).toBe('htft-2/1')
    m.ours.htft['2/1'] = 0.01 // later lines never re-judge a stamped match
    expect(viewsOf(data).get(m.id)!.answer.plotTwist?.key).toBe('htft-2/1')
  })

  it('shows no plot twist on a match stamped before plot twists existed', () => {
    const data = fresh()
    data.plot_twist_record_2014_26 = TWISTS
    const m = data.matches[0]
    m.usual!.htft = { ...m.usual!.htft, '2/1': 0.02 }
    m.ours.htft = { ...m.ours.htft, '2/1': 0.05 }
    expect(viewsOf(data).get(m.id)!.answer.plotTwist?.key).toBe('htft-2/1')
    m.call = { call: null, why_not: null, nearest: null, short: false, at: '2026-12-05T16:50:00+00:00' }
    expect(viewsOf(data).get(m.id)!.answer.plotTwist).toBeNull()
  })

  it('stamps no plot twist in a league outside its record', () => {
    const data = fresh()
    data.plot_twist_record_2014_26 = { ...TWISTS, leagues: ['nor-1'], league_names: ['Eliteserien'] }
    const m = data.matches[0]
    m.usual!.htft = { ...m.usual!.htft, '2/1': 0.02 }
    m.ours.htft = { ...m.ours.htft, '2/1': 0.05 }
    expect(viewsOf(data).get(m.id)!.answer.plotTwist).toBeNull()
    stampCalls(data)
    expect(m.call?.plot_twist).toBeNull()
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

describe("a cup's own bold record", () => {
  it('decides the kinds it has rows for in that league only, and the leagues’ record decides the rest', () => {
    const data = fresh()
    const views = viewsOf(data)
    const called = data.matches.find((m) => {
      const b = views.get(m.id)!.answer.call
      return b !== null && b.bold !== null
    })!
    const call = views.get(called.id)!.answer.call!
    const band = call.bold!.times
    // the cup's record says this kind ran hot in this league: it is no longer a held bold belief there
    data.cup_bold_records = {
      [called.league]: [{ bet: call.key, times: band, matches: 300, usual: 30, said: 45, happened: 40 }],
    }
    const after = viewsOf(data)
    expect(after.get(called.id)!.answer.call?.key).not.toBe(call.key)
    const other = data.matches.find((m) => m.league !== called.league && views.get(m.id)!.answer.call)!
    expect(after.get(other.id)!.answer).toEqual(views.get(other.id)!.answer)
  })
})

describe('leagues shown with chances only', () => {
  it('give their matches no Solid, why not or Kupon leg, keep every chance, and leave other leagues alone', () => {
    const data = fresh()
    const views = viewsOf(data)
    const called = data.matches.find((m) => {
      const a = views.get(m.id)!.answer
      return a.call !== null || a.whyNot !== null
    })!
    data.no_call_leagues = [called.league]
    const after = viewsOf(data)
    for (const m of data.matches.filter((x) => x.league === called.league)) {
      const v = after.get(m.id)!
      expect(v.answer.call).toBeNull()
      expect(v.answer.whyNot).toBeNull()
      expect(v.answer.plotTwist).toBeNull()
      expect(v.answer.nearest?.kind.group).toBe('result') // "No call" with our likeliest result
      expect(v.bets.map((b) => b.ours)).toEqual(views.get(m.id)!.bets.map((b) => b.ours))
      expect(kuponBet(v)).toBeNull()
    }
    for (const m of data.matches.filter((x) => x.league !== called.league)) expect(after.get(m.id)!.answer).toEqual(views.get(m.id)!.answer)
    stampCalls(data)
    expect(called.call?.call).toBeNull()
    expect(called.call?.why_not).toBeNull()
  })

  it('keep a call frozen at kickoff before the league lost its calls', () => {
    const data = fresh()
    const called = data.matches.find((m) => viewsOf(data).get(m.id)!.answer.call)!
    stampCalls(data)
    const key = called.call!.call
    data.no_call_leagues = [called.league]
    expect(viewsOf(data).get(called.id)!.answer.call?.key).toBe(key)
  })
})
