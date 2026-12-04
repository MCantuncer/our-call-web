import { describe, expect, it } from 'vitest'
import { allClubColours, clubColour, hueOf } from './clubs'

describe('club colours', () => {
  it('never reads as gold (you, live, Now) or green (it happened)', () => {
    for (const c of allClubColours()) {
      const h = hueOf(c)
      expect(h >= 25 && h <= 70, `${c} looks gold (hue ${h.toFixed(0)})`).toBe(false)
      expect(h >= 80 && h <= 175, `${c} looks green (hue ${h.toFixed(0)})`).toBe(false)
    }
  })

  it('uses the neutral light for black-and-white clubs and clubs it does not know', () => {
    expect(clubColour('/crests/juventus-fc.png')).toBe('var(--neutral-club)')
    expect(clubColour('/crests/somewhere-fc.png')).toBe('var(--neutral-club)')
    expect(clubColour('/crests/galatasaray.png')).toBe('#c8162f')
  })
})
