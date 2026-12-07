import { describe, expect, it } from 'vitest'
import type { BetKind } from './bets'
import type { Match, MatchFacts } from './football'
import { lossLine, minutesOf } from './lossLine'

const match = (home: string, away: string, facts?: MatchFacts) =>
  ({ home: { short: home }, away: { short: away }, facts }) as unknown as Match

const words = (kind: BetKind, m: Match) => lossLine(kind, m)?.words ?? null

const home = { group: 'result', side: 0 } as const
const away = { group: 'result', side: 2 } as const

/** Sunday 2026-12-06: the seven lost Solids and the three Kupon legs that lost, with the facts the odds job wrote. */
const SUNDAY: [string, BetKind, Match, string][] = [
  ['Nordsjaelland 1H', { group: 'firstHalf', side: 0 }, match('Nordsjaelland', 'Lyngby', { xg: [1.67, 0.62], shots_on: [8, 1], reds: [], pens: [] }), 'expected goals Nordsjaelland 1.67, Lyngby 0.62, shots on target Nordsjaelland 8, Lyngby 1'],
  ['Levski', away, match('Lokomotiv Plovdiv', 'Levski Sofia', { shots_on: [6, 4], reds: [], pens: [] }), 'shots on target Lokomotiv Plovdiv 6, Levski Sofia 4'],
  ['Twente', away, match('Go Ahead', 'Twente', { xg: [1, 1.92], shots_on: [5, 5], reds: [], pens: [] }), 'expected goals Go Ahead 1.00, Twente 1.92, shots on target Go Ahead 5, Twente 5'],
  ['Real Madrid', away, match('Athletic', 'Real Madrid', { xg: [1.05, 0.79], shots_on: [5, 3], reds: [{ min: '33', side: 'away' }], pens: [] }), 'Real Madrid red card 33 minutes, expected goals Athletic 1.05, Real Madrid 0.79'],
  ['NAC 2H', { group: 'secondHalf', side: 0 }, match('NAC Breda', 'Volendam', { xg: [3.29, 1.66], shots_on: [6, 3], reds: [], pens: [{ min: '56', side: 'away', scored: true }] }), 'Volendam scored a penalty, 56 minutes, expected goals NAC Breda 3.29, Volendam 1.66'],
  ['Vojvodina', home, match('Vojvodina', 'Novi Pazar', { shots_on: [7, 7], reds: [], pens: [] }), 'shots on target Vojvodina 7, Novi Pazar 7'],
  ['Atlético (own pen does not lead)', home, match('Atlético', 'Betis', { xg: [3.29, 1.91], shots_on: [7, 9], reds: [], pens: [{ min: '81', side: 'home', scored: true }] }), 'expected goals Atlético 3.29, Betis 1.91, shots on target Atlético 7, Betis 9'],
  ['Kocaelispor', away, match('Erzurumspor', 'Kocaelispor', { xg: [1.34, 1.85], shots_on: [6, 8], reds: [], pens: [{ min: '79', side: 'home', scored: true }] }), 'Erzurumspor scored a penalty, 79 minutes, expected goals Erzurumspor 1.34, Kocaelispor 1.85'],
  ['Rostov (their missed pen does not lead)', away, match('Fakel', 'Rostov', { xg: [1.12, 2.34], shots_on: [3, 8], reds: [{ min: '16', side: 'away' }], pens: [{ min: '62', side: 'away', scored: false }] }), 'Rostov red card 16 minutes, expected goals Fakel 1.12, Rostov 2.34'],
  ['Troyes–Lyon +1', { group: 'handicap', line: '+1', side: 2 }, match('Troyes', 'Lyon', { xg: [1.55, 1.45], shots_on: [5, 4], reds: [], pens: [] }), 'expected goals Troyes 1.55, Lyon 1.45, shots on target Troyes 5, Lyon 4'],
]

describe('the loss line', () => {
  it.each(SUNDAY)('%s', (_, kind, m, want) => expect(words(kind, m)).toBe(want))

  it('marks our side in each pair, and nobody when the bet backs nobody', () => {
    expect(lossLine(away, SUNDAY[2][2])!.pairs).toEqual([
      { kind: 'xg', values: [1, 1.92], ours: 1 },
      { kind: 'on', values: [5, 5], ours: 1 },
    ])
    const level = { group: 'handicap', line: '+2', side: 1 } as const
    expect(lossLine(level, SUNDAY[0][2])!.pairs.map((p) => p.ours)).toEqual([null, null])
  })

  it('names the club of each event: the booked side, or the side that scored the penalty', () => {
    expect(lossLine(away, SUNDAY[3][2])!.event).toEqual({ type: 'red', side: 'away', min: '33' })
    expect(lossLine({ group: 'secondHalf', side: 0 }, SUNDAY[4][2])!.event).toEqual({ type: 'pen', side: 'away', min: '56' })
  })

  it('reads an event only inside the call’s minutes', () => {
    const facts = { xg: [1, 1] as [number, number], reds: [{ min: '45+2', side: 'home' as const }], pens: [{ min: '46', side: 'away' as const, scored: true }] }
    const m = match('A', 'B', facts)
    expect(lossLine({ group: 'firstHalf', side: 0 }, m)!.event).toMatchObject({ type: 'red', min: '45+2' })
    expect(lossLine({ group: 'secondHalf', side: 0 }, m)!.event).toMatchObject({ type: 'pen', min: '46' })
    expect(lossLine(home, m)!.event).toMatchObject({ type: 'red' })
  })

  it('leads with the red card when it comes in the same minute as their penalty', () => {
    const m = match('A', 'B', { reds: [{ min: '60', side: 'away' }], pens: [{ min: '60', side: 'home', scored: true }], shots_on: [3, 2] })
    expect(words(away, m)).toBe('B red card 60 minutes, shots on target A 3, B 2')
  })

  it('reads a goal bet’s expected goals against its line, with no event', () => {
    const m = match('Trabzonspor', 'Çorum', { xg: [2.12, 0.85], shots_on: [4, 5], reds: [{ min: '20', side: 'home' }], pens: [] })
    expect(lossLine({ group: 'teamGoals', team: 'home', over: true, line: '2.5' }, m)).toEqual({
      pairs: [],
      goals: { team: 'home', xg: 2.12, line: '2.5', range: false },
      words: 'Trabzonspor expected goals 2.12, under the 2.5 line',
    })
    expect(words({ group: 'goals', over: false, line: '2.5' }, m)).toBe('total expected goals 2.97, over the 2.5 line')
    expect(words({ group: 'range', range: '2-3' }, m)).toBe('total expected goals 2.97, range 2 to 3')
    expect(lossLine({ group: 'btts', yes: true }, m)!.pairs).toEqual([{ kind: 'xg', values: [2.12, 0.85], ours: null }])
  })

  it('falls back to shots on target, and says nothing without facts', () => {
    expect(words({ group: 'goals', over: true, line: '2.5' }, match('A', 'B', { shots_on: [2, 1], reds: [], pens: [] }))).toBe('shots on target A 2, B 1')
    expect(lossLine(home, match('A', 'B'))).toBeNull()
    expect(lossLine(home, match('A', 'B', { reds: [], pens: [] }))).toBeNull()
  })

  it('maps a bet to its minutes', () => {
    expect(minutesOf({ group: 'firstHalf', side: 1 })).toBe('firstHalf')
    expect(minutesOf({ group: 'secondHalf', side: 1 })).toBe('secondHalf')
    expect(minutesOf({ group: 'htft', htft: '1/2' })).toBe('match')
  })
})
