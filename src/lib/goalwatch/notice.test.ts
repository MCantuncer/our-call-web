import { describe, expect, it } from 'vitest'
import fixture from '../../../e2e/fixtures/goalwatch-live.json'
import type { LiveDay } from './live'
import { alertKeys, newsSince, openAlerts, titleOf } from './notice'

const day = fixture as unknown as LiveDay
const names = new Map<string, readonly [string, string]>([
  ['rennes-brest', ['Rennes', 'Brest']],
  ['trabzonspor-corum', ['Trabzonspor', 'Çorum']],
  ['besiktas-samsunspor', ['Beşiktaş', 'Samsunspor']],
])

describe('noticing goal watch alerts', () => {
  it('names the newest open alert in the tab title', () => {
    expect(openAlerts(day).map((f) => f.id)).toEqual(['rennes-brest', 'trabzonspor-corum'])
    expect(titleOf(day, names, 'Our Call')).toBe('⚽ 49′ Rennes v Brest 84% · Our Call')
  })

  it('keeps the plain title with nothing open', () => {
    expect(titleOf(null, names, 'Our Call')).toBe('Our Call')
    expect(titleOf({ updated: '', matches: {} }, names, 'Our Call')).toBe('Our Call')
  })

  it('says who to win from here', () => {
    const one: LiveDay = { updated: '', matches: { 'besiktas-samsunspor': { ...day.matches['besiktas-samsunspor'] } } }
    const m = one.matches['besiktas-samsunspor']
    m.alerts = m.alerts.map((a) => ({ ...a, outcome: 'open' as const }))
    expect(titleOf(one, names, 'Our Call')).toBe('🏆 44% Beşiktaş to win · Our Call')
  })

  it('announces only what fired or settled since the last look', () => {
    const seen = alertKeys(day)
    expect(newsSince(seen, day, names)).toBe('')
    const later = structuredClone(day)
    const ft = later.matches['rennes-brest'].alerts.find((a) => a.target === 'ft')!
    Object.assign(ft, { outcome: 'landed', goalMinute: 76, goalHalf: 2 })
    expect(newsSince(seen, later, names)).toBe(
      'Goal watch, Rennes v Brest: goal alert by full time at 49 minutes, 2-1: 84%, usually 77%, goal at 76 minutes.',
    )
  })
})
