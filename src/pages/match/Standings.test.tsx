import { fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { LeagueTable, MatchdayData, TableRow } from '../../lib/football'
import { linesOf, sentence, signed, storyOf } from '../../lib/standings'
import { Standings } from './Standings'

const data = JSON.parse(readFileSync('e2e/fixtures/whynot-matchday.json', 'utf8')) as MatchdayData
const match = (home: string) => {
  const m = data.matches.find((x) => x.home.short === home)
  if (!m) throw new Error(`no match for ${home}`)
  return m
}
const epl = data.tables!['Premier League']
const row = (t: LeagueTable, short: string) => t.rows.find((r) => r.club.short === short)!

/** The Premier League in May: 4 games left, every line settled for some, a fight for others. */
function may(): LeagueTable {
  const rows: TableRow[] = epl.rows.map((r, i) => ({ ...r, played: 34, left: 4, points: 80 - i * 3, open: [] }))
  rows[0].open = ['title']
  rows[1].open = ['title']
  rows[16].open = ['safety'] // 2 above the drop, 4 left: a fight
  rows[16].points = rows[17].points + 2
  rows[17].open = ['safety']
  rows[19].points = 10 // gone
  return { ...epl, rows }
}

describe('Table', () => {
  it('rules the title, Europe and the drop once, at the split between the last club in and the first out', () => {
    const lines = linesOf(epl)
    expect(lines.map((l) => [l.key, l.k])).toEqual([['title', 1], ['europe', 6], ['drop', 17]])
    expect(lines[1].at).toBe((epl.rows[5].points + epl.rows[6].points) / 2)
  })

  it('signs each gap: clear of a line it is inside, short of one it is chasing', () => {
    const s = storyOf(epl, row(epl, 'Spurs'))
    const measured = s.lines.filter((l) => l.measured)
    expect(measured.map((l) => [l.key, signed(l)])).toEqual([['europe', '−2'], ['drop', '+10']])
    expect(sentence(s)).toBe(
      'Spurs, 8th on 19 points, 25 games left. 11 points behind leaders Arsenal in the title race. ' +
        '2 points behind 6th-placed Brentford, the last European place. 10 points clear of the drop zone, above 18th-placed Sunderland.',
    )
  })

  it('shows both clubs on one road each, home first, with the league one tap away', () => {
    render(<Standings match={match('Spurs')} table={epl} />)
    const sec = screen.getByRole('region', { name: 'Table' })
    const clubs = within(sec).getByRole('list', { name: 'Spurs and Arsenal in the Premier League, table to 3 Dec' })
    const items = within(clubs).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent(/^Spurs, 8th on 19 points/)
    expect(items[1]).toHaveTextContent(/^Arsenal, 1st on 30 points, 25 games left\. Top, 4 points clear of 2nd-placed Man City\./)
    expect([...sec.querySelectorAll('.tb-num')].map((t) => t.textContent)).toEqual(['+10', '−2', '+4'])
    expect(sec.querySelectorAll('.tb-rule.tb-title line')).toHaveLength(4) // a double rule on each road
    const more = within(sec).getByRole('button', { name: 'Premier League table' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(more)
    const t = within(sec).getByRole('table')
    expect(within(t).getAllByRole('row')).toHaveLength(21)
    expect(t.querySelector('tr.s-europe')).toHaveTextContent('Brentford')
    expect([...t.querySelectorAll('tr.us')].map((r) => r.querySelector('.nm')!.textContent)).toEqual(['Arsenal', 'Spurs'])
  })

  it('in the run-in: a settled club loses its numbers, a fight is drawn heavier, facts are named only once true', () => {
    const t = may()
    const settled = storyOf(t, t.rows[9])
    expect(settled.state).toBe('settled')
    expect(sentence(settled)).toMatch(/Nothing left to play for\.$/)
    const fight = storyOf(t, t.rows[16])
    expect(fight.lines.find((l) => l.key === 'drop')).toMatchObject({ fight: true, gap: 2, inside: true })
    expect(storyOf(t, t.rows[19]).state).toBe('relegated')
    const m = { ...match('Spurs'), home: t.rows[9].club, away: t.rows[16].club }
    const { container } = render(<Standings match={m} table={t} />)
    const [a, b] = container.querySelectorAll('li.tb-club')
    expect(a.querySelectorAll('.tb-num')).toHaveLength(0)
    expect(b.querySelector('.tb-num.fight')).toHaveTextContent('+2')
    expect(b.querySelectorAll('.tb-cap')).toHaveLength(2) // the road stops where 4 games can take it
  })

  it('names champions and the relegated in the header', () => {
    const t = may()
    t.rows[0].open = []
    t.rows[1].open = []
    const m = { ...match('Spurs'), home: t.rows[0].club, away: t.rows[19].club }
    const { container } = render(<Standings match={m} table={t} />)
    expect([...container.querySelectorAll('.tb-state')].map((e) => e.textContent)).toEqual(['Champions', 'Relegated'])
  })

  it('a league with no zones keeps the road and drops the rules and numbers', () => {
    const t = { ...epl, zones: {} }
    const { container } = render(<Standings match={match('Spurs')} table={t} />)
    expect(container.querySelectorAll('.tb-rule, .tb-num, .tb-names')).toHaveLength(0)
    expect(container.querySelectorAll('.tb-road')).toHaveLength(2)
  })

  it('stays away when a club is not in the table', () => {
    const { container } = render(<Standings match={{ ...match('Spurs'), home: { ...match('Spurs').home, short: 'Nowhere' } }} table={epl} />)
    expect(container).toBeEmptyDOMElement()
  })
})
