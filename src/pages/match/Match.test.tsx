import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SAMPLE } from '../../lib/sample'
import { viewsOf } from '../../lib/views'
import { Match } from './Match'

const views = viewsOf(SAMPLE)
const show = (id: string) => {
  const view = views.get(id)
  if (!view) throw new Error(`no match ${id}`)
  return render(<Match view={view} linesAsOf={SAMPLE.lines_as_of} source="iddaa" timeZone="Europe/Istanbul" />)
}

describe('Match', () => {
  it('heads the card with the teams, kickoff in the viewer’s time and the league', () => {
    show('arsenal-man-city')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Arsenal FC v Manchester City')
    expect(screen.getByText(/Sun 29 Nov · Premier League/)).toHaveTextContent('19:30 · Sun 29 Nov · Premier League')
    expect(screen.getByRole('link', { name: /Matchday/ })).toHaveAttribute('href', '#matchday/2026-11-29')
  })

  it('shows our call with its odds, our chance and its record', () => {
    show('arsenal-man-city')
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveTextContent('Under 2.5')
    expect(call).toHaveTextContent('2.12iddaa')
    expect(call).toHaveTextContent('54%ours')
    expect(within(call).getByRole('link', { name: /said 52\.5%, happened 50\.5% in 3,158 matches/ })).toHaveAttribute(
      'href',
      '#record/goals/under2.5/50-55/arsenal-man-city',
    )
  })

  it('says No bet with the struck figure when the record corrects us', () => {
    show('espanol-getafe')
    const call = screen.getByRole('region', { name: 'Our call' })
    expect(call).toHaveTextContent('No bet')
    expect(within(call).getByLabelText('ours 73%, corrected by the record to 60%')).toBeInTheDocument()
  })

  it('folds every bet by group, match result open', () => {
    show('arsenal-man-city')
    const groups = screen.getAllByRole('button', { expanded: false })
    expect(groups.map((g) => g.querySelector('.mt-group-title')?.textContent)).toEqual([
      'Goals',
      'Goal range',
      'First half',
      'Second half',
      'HT/FT',
      'Exact score',
    ])
    expect(screen.getByRole('button', { name: /Match result/ })).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the six likeliest scores, then all 25', () => {
    show('arsenal-man-city')
    fireEvent.click(screen.getByRole('button', { name: /Exact score/ }))
    const list = () => document.getElementById('mt-group-score')
    expect(list()?.querySelectorAll('.mt-bet')).toHaveLength(6)
    fireEvent.click(screen.getByRole('button', { name: 'All 25 scores' }))
    expect(list()?.querySelectorAll('.mt-bet')).toHaveLength(25)
  })
})
