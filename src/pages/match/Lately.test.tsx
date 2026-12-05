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
/** Each line as it shows: date, home, score, away. */
const lines = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((li) => [...li.querySelectorAll('.lt-dt, .lt-h, .lt-ft, .lt-a')].map((e) => e.textContent).join(' '))

describe('Lately', () => {
  it('switches between the two clubs, named, and their head to head', () => {
    const lt = show(match('Spurs'))
    const tabs = within(lt).getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Spurs', 'H2H', 'Arsenal'])
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[1].querySelectorAll('.crest')).toHaveLength(2)
    fireEvent.click(tabs[2])
    expect(within(lt).getByRole('tabpanel')).toHaveAccessibleName('Arsenal, last 5')
    expect(within(lt).getByRole('list', { name: 'Arsenal, last 5 league games, latest last' })).toBeInTheDocument()
  })

  it('lists five matches top to bottom, the latest at the bottom, each as it was played', () => {
    const lt = show(match('Spurs'))
    const list = within(lt).getByRole('list', { name: 'Spurs, last 5 league games, latest last' })
    expect(lines(list)).toEqual([
      '31 Oct Spurs 2–0 Palace',
      '7 Nov Leeds 1–0 Spurs',
      '21 Nov Spurs 2–0 Ipswich',
      '29 Nov Sunderland 0–2 Spurs',
      '3 Dec Spurs 1–1 Fulham',
    ])
    const rows = within(list).getAllByRole('listitem')
    expect(rows[4]).toHaveTextContent('Drew 1–1 at home to Fulham, 0–1 at half time, 3 December, the latest.')
    expect(rows[1]).toHaveTextContent('Lost 0–1 away at Leeds, 0–0 at half time, 7 November.')
    // the first half, small under the score, as played
    expect(rows[1].querySelector('.lt-ht')).toHaveTextContent('0–0')
    expect(rows[1].querySelector('.lt-h')).toHaveClass('lt-win')
  })

  it('tells the meetings from nobody’s side: as played, the winner in ink, no result colour', () => {
    const lt = show(match('Spurs'))
    fireEvent.click(within(lt).getByRole('tab', { name: /head to head/ }))
    const list = within(lt).getByRole('list', { name: 'Spurs and Arsenal, last 5 meetings, latest last' })
    expect(lines(list).at(-1)).toBe('Feb2026 Spurs 1–4 Arsenal')
    for (const li of within(list).getAllByRole('listitem')) {
      expect(li).toHaveTextContent(/^Arsenal won \d–\d (at home|away at Spurs), \d–\d at half time, \d+ \w+ 20\d\d/)
      expect(li).not.toHaveClass('L')
    }
    const last = within(list).getAllByRole('listitem').at(-1)!
    expect(last).toHaveTextContent('Arsenal won 4–1 away at Spurs, 1–1 at half time, 22 February 2026, the latest meeting.')
    expect(last.querySelector('.lt-ht')).toHaveTextContent('1–1')
  })

  it('marks each match on the line: a brush stroke for a win, a ring for a draw, a cut for a defeat, a dot at the latest', () => {
    const lt = show(match('Spurs'))
    const rows = lt.querySelectorAll('.lt-r')
    expect([...rows].map((r) => r.classList[1])).toEqual(['W', 'L', 'W', 'W', 'D'])
    expect(rows[3].querySelector('.lt-br')).not.toBeNull()
    expect(rows[1].querySelector('.lt-cut')).not.toBeNull()
    expect(rows[1].querySelector('.lt-br')).toBeNull()
    expect(rows[4].querySelector('.lt-o')).not.toBeNull()
    expect(rows[4].querySelector('.lt-dot')).not.toBeNull()
    expect(rows[3].querySelector('.lt-dot')).toBeNull()
  })

  it('keeps the head to head line undyed: no brush stroke for either side', () => {
    const lt = show(match('Spurs'))
    fireEvent.click(within(lt).getByRole('tab', { name: /head to head/ }))
    expect(lt.querySelectorAll('.lt-mt .lt-br')).toHaveLength(0)
  })

  it('a meeting drawn has no winner; short head to heads say how many', () => {
    const m = match('Schalke')
    const met = meetingsOf(m)
    expect(met).toHaveLength(2)
    expect(met[1].winner).toBeNull()
    const lt = show(m)
    fireEvent.click(within(lt).getByRole('tab', { name: /head to head/ }))
    expect(lt).toHaveTextContent('last 2 meetings in five years')
    const draw = within(within(lt).getByRole('list', { name: /last 2 meetings/ })).getAllByRole('listitem')[1]
    expect(draw).toHaveTextContent(/^Drew 2–2 at Schalke, /)
    expect(draw.querySelector('.lt-win')).toBeNull()
  })

  it('moves along the tabs with the arrow keys, one tab stop', () => {
    const lt = show(match('Spurs'))
    const tabs = within(lt).getAllByRole('tab')
    expect(tabs.map((t) => t.tabIndex)).toEqual([0, -1, -1])
    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' })
    expect(within(lt).getAllByRole('tab')[2]).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(within(lt).getAllByRole('tab')[2], { key: 'Home' })
    expect(within(lt).getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true')
  })

  it('leaves the half out when the source has none', () => {
    const m = match('Spurs')
    const form = { ...m.form!, home: m.form!.home.map((r) => ({ ...r, htFor: null, htAgainst: null })) }
    const lt = show({ ...m, form })
    expect(lt.querySelectorAll('.lt-ht')).toHaveLength(0)
    expect(within(lt).getAllByRole('listitem')[1]).toHaveTextContent('Lost 0–1 away at Leeds, 7 November.')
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
