import { fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Match, MatchdayData } from '../../lib/football'
import { dayOf, meetingsOf } from '../../lib/lately'
import { Lately } from './Lately'

const data = JSON.parse(readFileSync('e2e/fixtures/whynot-matchday.json', 'utf8')) as MatchdayData
const match = (home: string) => {
  const m = data.matches.find((x) => x.home.short === home)
  if (!m) throw new Error(`no match for ${home}`)
  return m
}
const show = (m: Match) => {
  render(<Lately match={m} />)
  return screen.getByRole('region', { name: 'Lately' })
}

describe('Lately', () => {
  it("reads each side's last 5 and their meetings, oldest first, one sentence a match", () => {
    const lt = show(match('Spurs'))
    const spurs = within(lt).getByRole('list', { name: 'Spurs, last 5 league games, oldest first' })
    const rows = within(spurs).getAllByRole('listitem')
    expect(rows).toHaveLength(5)
    expect(rows[0]).toHaveTextContent('Won 2–0 at home to Palace, 31 October.')
    expect(rows[1]).toHaveTextContent('Lost 0–1 away at Leeds, 7 November.')
    expect(rows[4]).toHaveTextContent('Drew 1–1 at home to Fulham, 3 December, the latest.')
    expect(within(lt).getByRole('list', { name: 'Arsenal, last 5 league games, oldest first' })).toBeInTheDocument()
    expect(within(lt).getByRole('list', { name: 'Spurs and Arsenal, last 5 meetings, oldest first' })).toBeInTheDocument()
  })

  it('tells the meetings from nobody’s side: who won, where, winner’s goals first', () => {
    const lt = show(match('Spurs'))
    const met = within(within(lt).getByRole('list', { name: /last 5 meetings/ })).getAllByRole('listitem')
    // Arsenal won all five: never a "Lost" for Spurs, never a result colour
    for (const li of met) {
      expect(li).toHaveTextContent(/^Arsenal won \d–\d (at home|away at Spurs), \d+ \w+ 20\d\d/)
      expect(li).not.toHaveClass('L')
    }
    expect(met[4]).toHaveTextContent('Arsenal won 4–1 away at Spurs, 22 February 2026, the latest meeting.')
  })

  it('prints every score as it was played, with the visitor on the right', () => {
    const lt = show(match('Spurs'))
    const scores = (name: RegExp) =>
      within(within(lt).getByRole('list', { name })).getAllByRole('listitem').map((li) => li.querySelector('.lt-f')!.textContent)
    // Spurs at Leeds lost 0-1: Leeds hosted, so LEE 1–0 with Leeds on the left
    expect(scores(/^Spurs, last 5/)).toEqual(['2–0CRY', 'LEE1–0', '2–0IPS', 'SUN0–2', '1–1FUL'])
    // Arsenal won 4-1 at Spurs: Spurs' 1 on the left, Arsenal's crest on the right
    const met = within(lt).getByRole('list', { name: /last 5 meetings/ })
    const last = within(met).getAllByRole('listitem')[4].querySelector('.lt-f')!
    expect(last.textContent).toBe('1–4')
    expect(last.lastElementChild?.previousElementSibling).toHaveClass('crest')
    expect(last.querySelector('.lt-hv')).toHaveTextContent('4')
  })

  it('draws the thread from the result: taut for a win, a loop for a draw, a snap for a defeat, a knot on the newest', () => {
    const lt = show(match('Spurs'))
    const cells = within(lt).getByRole('list', { name: /^Spurs, last 5/ }).querySelectorAll('.lt-m')
    expect([...cells].map((c) => c.classList[1])).toEqual(['W', 'L', 'W', 'W', 'D'])
    expect(cells[0].querySelector('.lt-tt')).not.toBeNull()
    expect(cells[1].querySelectorAll('.lt-ln')).toHaveLength(2)
    expect(cells[1].querySelectorAll('.lt-fr')).toHaveLength(2)
    expect(cells[4].querySelector('.lt-lp')).not.toBeNull()
    expect(cells[4].querySelector('.lt-kn')).not.toBeNull()
    expect(cells[3].querySelector('.lt-kn')).toBeNull()
  })

  it('a meeting drawn has no winner and no crest; short meeting rows say how many', () => {
    const m = match('Schalke')
    const met = meetingsOf(m)
    expect(met).toHaveLength(2)
    expect(met[1].winner).toBeNull()
    const lt = show(m)
    expect(lt).toHaveTextContent('last 2 meetings')
    const draw = within(within(lt).getByRole('list', { name: /last 2 meetings/ })).getAllByRole('listitem')[1]
    expect(draw.querySelector('.crest')).toBeNull()
    expect(draw).toHaveTextContent(/^Drew 2–2 at Schalke, /)
  })

  it('reads a tapped match in the row label and steps back on the second tap', () => {
    const lt = show(match('Spurs'))
    const row = lt.querySelectorAll('.lt-row')[0] as HTMLElement
    const leeds = row.querySelectorAll<HTMLLIElement>('.lt-m')[1]
    leeds.getBoundingClientRect = () => ({ left: 72, width: 72, top: 0, height: 56 }) as DOMRect
    fireEvent.focus(leeds)
    expect(row).toHaveClass('reading')
    expect(row.querySelector('.lt-read')).toHaveTextContent('Lost0–1at Leeds · 7 Nov')
    expect(leeds).toHaveClass('on')
    fireEvent.keyDown(leeds, { key: 'Escape' })
    expect(row).not.toHaveClass('reading')
  })

  it('keeps one tab stop per row, on the newest', () => {
    const lt = show(match('Spurs'))
    for (const ol of lt.querySelectorAll('ol')) {
      const stops = [...ol.querySelectorAll('li')].map((li) => li.tabIndex)
      expect(stops.filter((t) => t === 0)).toHaveLength(1)
      expect(stops.at(-1)).toBe(0)
    }
  })

  it('stays away without form', () => {
    const { container } = render(<Lately match={{ ...match('Spurs'), form: undefined }} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('dayOf', () => {
  it('drops the year when it is this one', () => {
    expect(dayOf('2026-12-03', '2026')).toBe('3 Dec')
    expect(dayOf('2025-11-23', '2026')).toBe('23 Nov 2025')
    expect(dayOf('2026-02-22', '2026', { long: true, year: true })).toBe('22 February 2026')
  })
})
