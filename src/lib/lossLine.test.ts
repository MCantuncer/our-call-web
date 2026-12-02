import { describe, expect, it } from 'vitest'
import type { BetKind } from './bets'
import type { Match, MatchFacts } from './football'
import { lossLine, minutesOf, textOf } from './lossLine'

const match = (home: string, away: string, facts?: MatchFacts) =>
  ({ home: { short: home }, away: { short: away }, facts }) as unknown as Match

const line = (kind: BetKind, m: Match) => {
  const l = lossLine(kind, m)
  return l ? l.facts.map(textOf).join(' · ') : null
}

const home = { group: 'result', side: 0 } as const
const away = { group: 'result', side: 2 } as const

/** Sunday 2026-12-06: the seven lost Solids and the three Kupon legs that lost, with the facts the odds job wrote. */
const SUNDAY: [string, BetKind, Match, string][] = [
  ['Nordsjaelland 1H', { group: 'firstHalf', side: 0 }, match('Nordsjaelland', 'Lyngby', { xg: [1.67, 0.62], shots_on: [8, 1], reds: [], pens: [] }), 'xG 1.67–0.62 · on target 8–1'],
  ['Levski', away, match('Lokomotiv Plovdiv', 'Levski Sofia', { shots_on: [6, 4], reds: [], pens: [] }), 'on target 6–4'],
  ['Twente', away, match('Go Ahead', 'Twente', { xg: [1, 1.92], shots_on: [5, 5], reds: [], pens: [] }), 'xG 1.00–1.92 · on target 5–5'],
  ['Real Madrid', away, match('Athletic', 'Real Madrid', { xg: [1.05, 0.79], shots_on: [5, 3], reds: [{ min: '33', side: 'away' }], pens: [] }), 'Real Madrid red card 33′ · xG 1.05–0.79'],
  ['NAC 2H', { group: 'secondHalf', side: 0 }, match('NAC Breda', 'Volendam', { xg: [3.29, 1.66], shots_on: [6, 3], reds: [], pens: [{ min: '56', side: 'away', scored: true }] }), 'Volendam penalty 56′ · xG 3.29–1.66'],
  ['Vojvodina', home, match('Vojvodina', 'Novi Pazar', { shots_on: [7, 7], reds: [], pens: [] }), 'on target 7–7'],
  ['Atlético (own pen does not lead)', home, match('Atlético', 'Betis', { xg: [3.29, 1.91], shots_on: [7, 9], reds: [], pens: [{ min: '81', side: 'home', scored: true }] }), 'xG 3.29–1.91 · on target 7–9'],
  ['Kocaelispor', away, match('Erzurumspor', 'Kocaelispor', { xg: [1.34, 1.85], shots_on: [6, 8], reds: [], pens: [{ min: '79', side: 'home', scored: true }] }), 'Erzurumspor penalty 79′ · xG 1.34–1.85'],
  ['Rostov (their missed pen does not lead)', away, match('Fakel', 'Rostov', { xg: [1.12, 2.34], shots_on: [3, 8], reds: [{ min: '16', side: 'away' }], pens: [{ min: '62', side: 'away', scored: false }] }), 'Rostov red card 16′ · xG 1.12–2.34'],
  ['Troyes–Lyon +1', { group: 'handicap', line: '+1', side: 2 }, match('Troyes', 'Lyon', { xg: [1.55, 1.45], shots_on: [5, 4], reds: [], pens: [] }), 'xG 1.55–1.45 · on target 5–4'],
]

describe('the loss line', () => {
  it.each(SUNDAY)('%s', (_, kind, m, want) => expect(line(kind, m)).toBe(want))

  it('weighs our side: its figure is the one at our index', () => {
    const l = lossLine(away, SUNDAY[2][2])!
    expect(l.facts[0]).toEqual({ type: 'pair', label: 'xG', values: ['1.00', '1.92'], ours: 1 })
    expect(l.words).toBe('xG 1.00 to 1.92, on target 5 to 5')
  })

  it('reads an event only inside the call’s minutes', () => {
    const facts = { xg: [1, 1] as [number, number], reds: [{ min: '45+2', side: 'home' as const }], pens: [{ min: '46', side: 'away' as const, scored: true }] }
    const m = match('A', 'B', facts)
    expect(line({ group: 'firstHalf', side: 0 }, m)).toBe('A red card 45+2′ · xG 1.00–1.00')
    expect(line({ group: 'secondHalf', side: 0 }, m)).toBe('B penalty 46′ · xG 1.00–1.00')
    expect(line(home, m)).toBe('A red card 45+2′ · xG 1.00–1.00')
  })

  it('leads with the red card when it comes in the same minute as their penalty', () => {
    const m = match('A', 'B', { reds: [{ min: '60', side: 'away' }], pens: [{ min: '60', side: 'home', scored: true }], shots_on: [3, 2] })
    expect(line(away, m)).toBe('B red card 60′ · on target 3–2')
  })

  it('reads a goal bet’s xG against its line, with no event', () => {
    const m = match('Trabzonspor', 'Çorum', { xg: [2.12, 0.85], shots_on: [4, 5], reds: [{ min: '20', side: 'home' }], pens: [] })
    expect(line({ group: 'teamGoals', team: 'home', over: true, line: '2.5' }, m)).toBe('Trabzonspor xG 2.12 · line 2.5')
    expect(line({ group: 'goals', over: false, line: '2.5' }, m)).toBe('Total xG 2.97 · line 2.5')
    expect(line({ group: 'range', range: '2-3' }, m)).toBe('Total xG 2.97 · range 2–3')
    expect(line({ group: 'btts', yes: true }, m)).toBe('xG 2.12–0.85')
    expect(lossLine({ group: 'btts', yes: true }, m)!.facts[0]).toMatchObject({ ours: null })
  })

  it('falls back to shots on target, and says nothing without facts', () => {
    expect(line({ group: 'goals', over: true, line: '2.5' }, match('A', 'B', { shots_on: [2, 1], reds: [], pens: [] }))).toBe('on target 2–1')
    expect(line(home, match('A', 'B'))).toBeNull()
    expect(line(home, match('A', 'B', { reds: [], pens: [] }))).toBeNull()
  })

  it('maps a bet to its minutes', () => {
    expect(minutesOf({ group: 'firstHalf', side: 1 })).toBe('firstHalf')
    expect(minutesOf({ group: 'secondHalf', side: 1 })).toBe('secondHalf')
    expect(minutesOf({ group: 'htft', htft: '1/2' })).toBe('match')
  })
})
