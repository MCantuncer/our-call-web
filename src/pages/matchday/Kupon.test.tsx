import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { MatchdayData } from '../../lib/football'
import { landed } from '../../lib/bets'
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
  const day = [...views.values()].filter(
    (v) => v.match.date === '2026-11-28' && Date.parse(`${v.match.date}T${v.match.kickoff_istanbul}:00+03:00`) > SAMPLE_NOW,
  )
  const called = day.find((v) => v.answer.call)!
  const other = day.find((v) => v !== called)!
  const otherBet = other.bets.find((b) => b.key !== other.answer.call?.key && b.key !== other.answer.whyNot?.key && b.odds > 1.5)!
  const legs = [legOf(called.match, called.answer.call!), legOf(other.match, otherBet)]
  data.kupons = [
    kuponOf('2026-11-28', 5, legs, '2026-11-28T08:00:00Z'),
    kuponOf('2026-11-28', 12, legs.slice(0, 1).concat(legs[1]), '2026-11-28T08:00:00Z'),
  ]
  return { data, views: viewsOf(data), called, other }
}

describe('Kupons on Matchday', () => {
  // A sheet you fold stays folded for that day: each test starts fresh.
  beforeEach(() => sessionStorage.clear())

  // First in the file: a Kupon arrives once per page, and the page outlives each test.
  it('lets a Kupon arrive once: folding and opening it again does not replay it', () => {
    const { data, views } = withKupons()
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    const line = () => screen.getByRole('button', { name: /^Kupon 12\+, / })
    expect(line()).toHaveClass('kp-arrive')
    fireEvent.click(line())
    const sheet = () => screen.getAllByRole('region', { name: 'Kupon 12+' })[0]
    expect(sheet()).toHaveClass('kp-arrive')
    expect(sheet().querySelector('.kp-legs > li')).toHaveStyle({ '--i': '0' })
    fireEvent.click(screen.getByRole('button', { name: /^Kupon 12\+ made / }))
    expect(line()).not.toHaveClass('kp-arrive')
    fireEvent.click(line())
    expect(sheet()).not.toHaveClass('kp-arrive')
  })

  it('shows both Kupons closed as their sums; a tap opens one in place and the day keeps that choice', () => {
    const { data, views } = withKupons()
    const { unmount } = render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    const five = screen.getByRole('button', { name: /^Kupon 5\+, to come, / })
    expect(five).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('button', { name: /^Kupon 12\+, to come, / })).toHaveAttribute('aria-expanded', 'false')
    expect(five.querySelector('.kp-mk')).toBeNull()
    fireEvent.click(five)
    const head = screen.getByRole('button', {
      name: /^Kupon 5\+ made \d\d:\d\d · locks \d\d:\d\d$/,
    })
    expect(head).toHaveAttribute('aria-expanded', 'true')
    expect(head).toHaveFocus()
    const sheet = screen.getAllByRole('region', { name: 'Kupon 5+' })[0]
    expect(sheet.querySelectorAll('.kp-legs > li')).toHaveLength(2)
    expect(sheet.querySelector('.kp-legs .kp-mk')).toBeNull()
    // No mark, so no gap: the rail runs straight past legs still to come.
    expect(sheet.querySelector('.kp-has-mk')).toBeNull()
    unmount()
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    fireEvent.click(screen.getByRole('button', { name: /^Kupon 5\+ made / }))
    expect(screen.getByRole('button', { name: /^Kupon 5\+, to come, / })).toHaveFocus()
  })

  it('puts the figure on a shown call the Kupon holds, and gives any other leg its own line', () => {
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
    fireEvent.click(screen.getByRole('button', { name: /^Kupon 5\+, / }))
    const sheet = screen.getAllByRole('region', { name: 'Kupon' })[0]
    const leg = within(sheet)
      .getAllByRole('link')
      .find((a) => a.getAttribute('href')?.endsWith(other.match.id))!
    const row = screen.getByLabelText(/^Kupon leg: /).closest('li')!
    fireEvent.focus(leg)
    expect(row).toHaveClass('kp-lit')
    expect(leg).toHaveClass('kp-lit')
    fireEvent.blur(leg)
    expect(row).not.toHaveClass('kp-lit')
    fireEvent.focus(within(row).getAllByRole('link')[0])
    expect(leg).toHaveClass('kp-lit')
  })

  it('marks a leg only once it is on: a gold dot in play, and the Kupon says what still stands beside what it said', () => {
    const { data, views } = withKupons()
    const first = Math.min(...data.kupons!.flatMap((k) => k.legs.map((l) => Date.parse(`${l.date}T${l.kickoff_istanbul}:00+03:00`))))
    render(<Matchday data={data} views={views} now={first + 60_000} timeZone="Europe/Istanbul" />)
    const five = screen.getByRole('button', {
      name: /^Kupon 5\+, live, .*, ours now \d+%, said \d+%, 2 legs$/,
    })
    expect(five.querySelector('.kp-mk-live')).not.toBeNull()
    fireEvent.click(five)
    const sheet = screen.getAllByRole('region', { name: 'Kupon 5+' })[0]
    const marks = [...sheet.querySelectorAll('.kp-legs .kp-mk')]
    expect(marks.length).toBeGreaterThan(0)
    for (const m of marks) expect(m).toHaveClass('kp-mk-live')
    expect(within(sheet).getByText(/^said/)).toBeInTheDocument()
    expect(sheet.querySelector('.kp-legs > li:first-child')).toHaveClass('kp-b-ghost')
  })

  it('keeps a leg a later run took off as a quiet row under the sum, never struck', () => {
    const { data, views } = withKupons()
    const five = data.kupons!.find((k) => k.target === 5)!
    const gone = {
      ...five.legs[0],
      match: 'gone-match',
      key: 'result-2',
      kickoff_istanbul: '23:59',
    }
    five.dropped = [{ leg: gone, at: '2026-11-28T06:30:00Z' }]
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    fireEvent.click(screen.getByRole('button', { name: /^Kupon 5\+, / }))
    const sheet = screen.getAllByRole('region', { name: 'Kupon 5+' })[0]
    const was = within(sheet).getByRole('group', {
      name: /^Dropped at the 09:30 run: /,
    })
    expect(was).toHaveTextContent(/^dropped 09:30 · 23:59 /)
    expect(was.closest('li')).toBeNull()
    expect(sheet.querySelector('.kp-sum')!.compareDocumentPosition(was) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(sheet.querySelector('.pen, .kp-strike')).toBeNull()
  })

  it('folds two or more dropped legs into one line that opens', () => {
    const { data, views } = withKupons()
    const five = data.kupons!.find((k) => k.target === 5)!
    five.dropped = ['a', 'b'].map((m) => ({
      leg: { ...five.legs[0], match: m },
      at: '2026-11-28T06:30:00Z',
    }))
    render(<Matchday data={data} views={views} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    fireEvent.click(screen.getByRole('button', { name: /^Kupon 5\+, / }))
    const sheet = screen.getAllByRole('region', { name: 'Kupon 5+' })[0]
    const fold = within(sheet).getByRole('button', { name: /^2 dropped/ })
    expect(fold).toHaveAttribute('aria-expanded', 'false')
    expect(within(sheet).queryAllByRole('group', { name: /^Dropped at / })).toHaveLength(0)
    fireEvent.click(fold)
    expect(within(sheet).getAllByRole('group', { name: /^Dropped at / })).toHaveLength(2)
  })

  it('draws nothing for a file without Kupons', () => {
    render(<Matchday data={SAMPLE} views={viewsOf(SAMPLE)} now={SAMPLE_NOW} timeZone="Europe/Istanbul" />)
    expect(screen.queryByRole('region', { name: 'Kupon' })).toBeNull()
    expect(document.querySelector('.md-call-kp')).toBeNull()
  })

  it('shows how a played Kupon went: one cross, a dot on every leg that landed, the losing leg open with its line and strip, a tap opens any played leg', () => {
    const { data } = withKupons()
    const k = data.kupons![0]
    const scores: [number, number][] = [
      [0, 0],
      [1, 0],
      [0, 1],
      [2, 1],
      [1, 2],
      [3, 0],
      [0, 3],
      [1, 1],
      [3, 2],
    ]
    const results = scores.flatMap((ft) => scores.filter(([h, a]) => h <= ft[0] && a <= ft[1]).map((ht) => ({ ft, ht })))
    k.legs.forEach((leg, i) => {
      const m = data.matches.find((x) => x.id === leg.match)!
      m.result = results.find((r) => landed(leg.kind, r) === (i !== 0))!
      m.facts = { xg: [1.4, 0.6], shots_on: [5, 2], reds: [], pens: [] }
    })
    // Past midnight, while Saturday's last match (23:00) is still on: the day stays on the Matchday until it ends.
    const later = Date.parse('2026-11-28T21:30:00Z')
    render(<Matchday data={data} views={viewsOf(data)} now={later} day="2026-11-28" timeZone="Europe/Istanbul" />)
    fireEvent.click(screen.getByRole('button', { name: /^Kupon 5\+, lost, / }))
    const sheet = screen.getAllByRole('region', { name: 'Kupon 5+' })[0]
    const [lost, after] = within(sheet)
      .getAllByRole('button')
      .filter((b) => b.classList.contains('kp-row'))
    expect(lost).toHaveAttribute('aria-expanded', 'true')
    const lostRow = lost.closest('li')!
    expect(within(lostRow).getByRole('note', { name: /^How it was lost: / })).toBeInTheDocument()
    expect(within(lostRow).getByRole('img', { name: /, half time \d-\d/ })).toBeInTheDocument()
    expect(lostRow.querySelector('.hw-lost')).toBeNull()
    expect(lostRow).toHaveClass('kp-b-none')
    // One cross for the loss; a leg that landed after the break still gets its dot, in full ink.
    expect(sheet.querySelectorAll('.kp-mk-out')).toHaveLength(1)
    const afterRow = after.closest('li')!
    expect(afterRow).not.toHaveClass('kp-dead')
    expect(afterRow.querySelector('.kp-mk-in')).not.toBeNull()
    expect(after).toHaveAccessibleName(/landed after the Kupon was lost/)
    expect(after).toHaveAttribute('aria-expanded', 'false')
    expect(within(afterRow).queryByRole('note')).toBeNull()
    fireEvent.click(after)
    expect(after).toHaveAttribute('aria-expanded', 'true')
    expect(within(afterRow).getByRole('link', { name: /Open match/ })).toBeInTheDocument()
    fireEvent.click(after)
    expect(after).toHaveAttribute('aria-expanded', 'false')
  })
})
