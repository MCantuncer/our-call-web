import { describe, expect, it } from 'vitest'
import type { Match } from './football'
import { clockOf, dayIsOver, daysAhead, daysOf, isPlayedDate, kickoffGroups, kickoffOf, leaguesOf, nowSlot, openingDay, resultsOpeningDay } from './matchday'

const IST = 'Europe/Istanbul'
const LONDON = 'Europe/London'

const m = (id: string, date: string, kickoff: string, league = 'Premier League') =>
  ({ id, date, kickoff_istanbul: kickoff, league }) as unknown as Match

describe('kickoffs', () => {
  it('reads an Istanbul kickoff as one instant (UTC+3 all year)', () => {
    expect(new Date(kickoffOf(m('a', '2026-11-28', '20:00'))).toISOString()).toBe('2026-11-28T17:00:00.000Z')
  })

  it("shows times in the viewer's own zone", () => {
    const ko = kickoffOf(m('a', '2026-11-28', '20:00'))
    expect(clockOf(ko, IST)).toBe('20:00')
    expect(clockOf(ko, LONDON)).toBe('17:00')
  })
})

describe('daysOf', () => {
  const matches = [m('late', '2026-11-29', '01:30'), m('b', '2026-11-28', '22:45'), m('a', '2026-11-28', '16:00')]

  it('groups by the viewer’s date, matches in kickoff order', () => {
    const days = daysOf(matches, IST)
    expect(days.map((d) => [d.date, d.weekday, d.day, d.matches.map((x) => x.id)])).toEqual([
      ['2026-11-28', 'Sat', 28, ['a', 'b']],
      ['2026-11-29', 'Sun', 29, ['late']],
    ])
  })

  it('moves a match past midnight in Istanbul back a day for a viewer in London', () => {
    const days = daysOf(matches, LONDON)
    expect(days.map((d) => d.matches.map((x) => x.id))).toEqual([['a', 'b', 'late']])
  })
})

describe('openingDay', () => {
  const days = daysOf([m('a', '2026-11-28', '16:00'), m('b', '2026-11-30', '20:00')], IST)
  const at = (iso: string) => Date.parse(iso)

  it('opens on today when today has matches', () => {
    expect(openingDay(days, at('2026-11-28T08:40:00Z'), IST)?.date).toBe('2026-11-28')
  })

  it('opens on the next match day otherwise, and on the last when all are past', () => {
    expect(openingDay(days, at('2026-11-29T08:00:00Z'), IST)?.date).toBe('2026-11-30')
    expect(openingDay(days, at('2026-12-04T08:00:00Z'), IST)?.date).toBe('2026-11-30')
  })
})

describe('today onward', () => {
  // Fri 23:30 and Sat 15:00 / 22:45 in Istanbul.
  const days = daysOf([m('fri', '2026-11-27', '23:30'), m('sat1', '2026-11-28', '15:00'), m('sat2', '2026-11-28', '22:45')], IST)
  const at = (iso: string) => Date.parse(iso)

  it('keeps a day on the Matchday past midnight while its late match is still on', () => {
    // Sat 00:30 in Istanbul: Friday's 23:30 kickoff is an hour in.
    expect(daysAhead(days, at('2026-11-27T21:30:00Z')).map((d) => d.date)).toEqual(['2026-11-27', '2026-11-28'])
    expect(dayIsOver(days[0], at('2026-11-27T21:30:00Z'))).toBe(false)
  })

  it('lets a day go once its last match has had time to end, not at midnight', () => {
    // Sat 02:00: Friday's match ended (kickoff + 2h15); Saturday stays all day and past its own midnight.
    expect(daysAhead(days, at('2026-11-27T23:00:00Z')).map((d) => d.date)).toEqual(['2026-11-28'])
    expect(daysAhead(days, at('2026-11-28T21:30:00Z')).map((d) => d.date)).toEqual(['2026-11-28'])
    expect(daysAhead(days, at('2026-11-28T22:00:00Z'))).toEqual([])
  })

  it('reads a date behind Now as played: its day over, or before today with nothing on it', () => {
    const now = at('2026-11-28T09:00:00Z')
    expect(isPlayedDate('2026-11-27', days, now, IST)).toBe(true)
    expect(isPlayedDate('2026-11-20', days, now, IST)).toBe(true)
    expect(isPlayedDate('2026-11-28', days, now, IST)).toBe(false)
    expect(isPlayedDate('2026-11-30', days, now, IST)).toBe(false)
    // Still on after midnight: not played yet.
    expect(isPlayedDate('2026-11-27', days, at('2026-11-27T21:30:00Z'), IST)).toBe(false)
  })

  it('opens the Results on the last day with a settled call, not on a day with nothing decided yet', () => {
    expect(resultsOpeningDay(days, (x) => x.id === 'fri')?.date).toBe('2026-11-27')
    expect(resultsOpeningDay(days, () => false)?.date).toBe('2026-11-28')
    expect(resultsOpeningDay([], () => true)).toBeUndefined()
  })
})

describe('the timeline', () => {
  const day = daysOf([m('a', '2026-11-28', '16:00'), m('b', '2026-11-28', '16:00'), m('c', '2026-11-28', '19:00')], IST)[0]
  const groups = kickoffGroups(day.matches)

  it('puts matches with the same kickoff in one channel', () => {
    expect(groups.map((g) => g.matches.map((x) => x.id))).toEqual([['a', 'b'], ['c']])
  })

  it('lays Now before the first channel still to kick off', () => {
    expect(nowSlot(groups, day, Date.parse('2026-11-28T08:40:00Z'), IST)).toBe(0)
    expect(nowSlot(groups, day, Date.parse('2026-11-28T14:00:00Z'), IST)).toBe(1)
    expect(nowSlot(groups, day, Date.parse('2026-11-28T20:00:00Z'), IST)).toBe(2)
  })

  it('leaves Now off any other day', () => {
    expect(nowSlot(groups, day, Date.parse('2026-11-29T08:00:00Z'), IST)).toBeNull()
  })
})

describe('leaguesOf', () => {
  it('counts each league, Turkey first, then the fixed order, then the rest by name', () => {
    const ls = leaguesOf([
      m('a', '2026-11-28', '16:00', 'Serie A'),
      m('b', '2026-11-28', '16:00', 'Eredivisie'),
      m('c', '2026-11-28', '16:00', 'Süper Lig'),
      m('d', '2026-11-28', '16:00', 'Serie A'),
    ])
    expect(ls).toEqual([
      { league: 'Süper Lig', count: 1 },
      { league: 'Serie A', count: 2 },
      { league: 'Eredivisie', count: 1 },
    ])
  })

  it('carries each league its country, for the button to name it', () => {
    const pt = { ...m('a', '2026-12-06', '18:00', 'Primeira Liga'), country: 'Portugal' } as Match
    const ls = leaguesOf([m('b', '2026-12-06', '18:00', 'Championship'), pt])
    expect(ls).toEqual([
      { league: 'Primeira Liga', country: 'Portugal', count: 1 },
      { league: 'Championship', count: 1 },
    ])
  })

  it('puts English tiers in order below the top flights', () => {
    const ls = leaguesOf([
      m('a', '2026-12-06', '15:00', 'National League'),
      m('b', '2026-12-06', '15:00', 'League One'),
      m('c', '2026-12-06', '15:00', 'Championship'),
    ])
    expect(ls.map((x) => x.league)).toEqual(['Championship', 'League One', 'National League'])
  })

  it('puts the new top flights before the second tiers, and those after the English ones', () => {
    const ls = leaguesOf([
      m('a', '2026-12-06', '15:00', 'Eerste Divisie'),
      m('b', '2026-12-06', '15:00', 'Championship'),
      m('c', '2026-12-06', '15:00', 'TFF 1. Lig'),
      m('d', '2026-12-06', '15:00', 'Liga MX'),
    ])
    expect(ls.map((x) => x.league)).toEqual(['Liga MX', 'TFF 1. Lig', 'Championship', 'Eerste Divisie'])
  })
})
