import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { MatchdayData } from '../../lib/football'
import { kuponOf, legOf } from '../../lib/kupons'
import { SAMPLE, SAMPLE_NOW } from '../../lib/sample'
import { viewsOf } from '../../lib/views'
import { Matchday } from './Matchday'

// The sample's Saturday, before its kickoffs, with two made-up Kupons: one leg is a match's shown Solid, one is another bet of its match.
function withKupons() {
  const data = structuredClone(SAMPLE) as MatchdayData
  // The sample has every result in; the Kupon is made before them.
  for (const m of data.matches) delete m.result
  const views = viewsOf(data)
  const day = [...views.values()].filter((v) => v.match.date === '2026-11-28' && Date.parse(`${v.match.date}T${v.match.kickoff_istanbul}:00+03:00`) > SAMPLE_NOW)
  const called = day.find((v) => v.answer.call)!
  const other = day.find((v) => v !== called)!
  const otherBet = other.bets.find((b) => b.key !== other.answer.call?.key && b.key !== other.answer.whyNot?.key && b.odds > 1.5)!
  const legs = [legOf(called.match, called.answer.call!), legOf(other.match, otherBet)]
  data.kupons = [kuponOf('2026-11-28', 5, legs, '2026-11-28T08:00:00Z'), kuponOf('2026-11-28', 12, legs.slice(0, 1).concat(legs[1]), '2026-11-28T08:00:00Z')]
  return { data, views: viewsOf(data), called, other }
}

describe('Kupons on Matchday', () => {
  // A sheet you fold stays folded for that day: each test starts fresh.
  beforeEach(() => sessionStorage.clear())

  it('shows two stubs, the 5+ sheet open before the first kickoff', () => {
    const { data, views } = withKupons()
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    const five = screen.getByRole('button', { name: /^Kupon 5\+/ })
    expect(five).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: /^Kupon 12\+/ })).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(five)
    expect(five).toHaveAttribute('aria-expanded', 'false')
  })

  it("puts the figure on a shown call the Kupon holds, and gives any other leg its own line", () => {
    const { data, views, called, other } = withKupons()
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    const solid = screen.getAllByLabelText(/^Solid: .*, in Kupon 5\+ and 12\+$/)
    expect(solid.length).toBe(1)
    expect(within(solid[0]).getByText('5+')).toHaveClass('kp-fig')
    const own = screen.getByLabelText(/^Kupon leg: .*, in Kupon 5\+ and 12\+$/)
    expect(own).toHaveClass('md-call-kp')
    expect(own.closest('li')).toHaveClass('md-row-kp')
    expect(called.match.id).not.toBe(other.match.id)
  })

  it('lights a leg and its row together, from either side', () => {
    const { data, views, other } = withKupons()
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    const sheet = screen.getAllByRole('region', { name: 'Kupon' })[0]
    const leg = within(sheet).getAllByRole('link').find((a) => a.getAttribute('href')?.endsWith(other.match.id))!
    const row = screen.getByLabelText(/^Kupon leg: /).closest('li')!
    fireEvent.focus(leg)
    expect(row).toHaveClass('kp-lit')
    expect(leg).toHaveClass('kp-lit')
    fireEvent.blur(leg)
    expect(row).not.toHaveClass('kp-lit')
    fireEvent.focus(within(row).getAllByRole('link')[0])
    expect(leg).toHaveClass('kp-lit')
  })

  it('tears the slip off the pad once, when its first leg kicks off with the page open, and keeps it open', () => {
    const { data, views } = withKupons()
    const first = Math.min(...data.kupons!.flatMap((k) => k.legs.map((l) => Date.parse(`${l.date}T${l.kickoff_istanbul}:00+03:00`))))
    const at = (now: number) => <Matchday data={data} views={views} now={now} timeZone="Europe/Istanbul" />
    const { rerender } = render(at(SAMPLE_NOW))
    const sheet = () => document.querySelector('.kp .kp-sheet')
    expect(sheet()).not.toHaveClass('kp-tearing')
    expect(document.querySelector('.kp-pad')).not.toBeNull()
    rerender(at(first + 60_000))
    expect(sheet()).toHaveClass('kp-tearing')
    expect(document.querySelector('.kp')).toHaveClass('kp-torn')
    expect(document.querySelector('.kp .kp-pad')).toBeNull()
  })

  it('keeps a leg a later run took off, struck, in kickoff order', () => {
    const { data, views } = withKupons()
    const five = data.kupons!.find((k) => k.target === 5)!
    const gone = { ...five.legs[0], match: 'gone-match', key: 'result-2', kickoff_istanbul: '23:59' }
    five.dropped = [{ leg: gone, at: '2026-11-28T06:30:00Z' }]
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    const sheet = screen.getAllByRole('region', { name: 'Kupon' })[0]
    const was = within(sheet).getByRole('group', { name: /^Taken off after the 09:30 run: / })
    expect(was.closest('li')).toHaveClass('kp-was')
    expect(was.querySelector('.kp-strike')).not.toBeNull()
    const items = within(sheet).getAllByRole('listitem')
    expect(items.at(-1)).toBe(was.closest('li'))
  })

  it('draws nothing for a file without Kupons', () => {
    render(<Matchday data={SAMPLE} views={viewsOf(SAMPLE)} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    expect(screen.queryByRole('region', { name: 'Kupon' })).toBeNull()
    expect(document.querySelector('.md-call-kp')).toBeNull()
  })
})
