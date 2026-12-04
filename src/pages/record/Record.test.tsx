import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SAMPLE } from '../../lib/sample'
import { Record } from './Record'

describe('Record', () => {
  it('opens on the home win: the picture, its tally, and every range said and happened', () => {
    const { container } = render(<Record data={SAMPLE} />)
    expect(screen.getByText(/2021–22 to 2025–26/)).toHaveTextContent('Every match, 2021–22 to 2025–26 · 17,557 matches')
    expect(screen.getByRole('link', { name: 'Match result' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: '1 home' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('ranges on the mark').previousSibling).toHaveTextContent('11/15')
    expect(screen.getAllByText('too early')).toHaveLength(4)
    expect(container.querySelectorAll('.rc-dot')).toHaveLength(15)
    expect(container.querySelectorAll('.rc-ring')).toHaveLength(4)
    // It opens on the biggest range: 40-45%, 2,149 matches.
    expect(screen.getByRole('button', { current: true })).toHaveAccessibleName(/^40–45%: said 42\.5%, happened 42\.4%, 2,149 matches, on the mark$/)
  })

  it('signs the gap only where a range missed', () => {
    render(<Record data={SAMPLE} />)
    expect(screen.getByRole('button', { name: /^65–70%/ })).toHaveTextContent('+4.7')
    expect(screen.getByRole('button', { name: /^40–45%/ })).not.toHaveTextContent('+')
    expect(screen.getByRole('button', { name: /^65–70%/ })).toHaveAccessibleName(/off by 4\.7 points$/)
  })

  it('reads a range from its line in the ledger', () => {
    render(<Record data={SAMPLE} />)
    fireEvent.click(screen.getByRole('button', { name: /^75–80%/ }))
    const readout = document.querySelector('.rc-readout') as HTMLElement
    expect(readout).toHaveTextContent('75–80%491 matchessaid77.4%happened80.7%')
  })

  it('lights the range a match card sent you to, with the match and our chance', () => {
    render(<Record data={SAMPLE} place={{ tab: 'result', option: 'home', band: '45-50', match: 'arsenal-man-city' }} />)
    expect(screen.getByRole('link', { name: /Arsenal v Man City/ })).toHaveAttribute('href', '#match/arsenal-man-city')
    const lit = screen.getByRole('button', { current: true })
    expect(lit).toHaveAccessibleName(/^45–50%/)
    expect(within(lit).getByText('Arsenal').parentElement).toHaveTextContent('Arsenal48%')
    expect(document.querySelector('.rc-readout')).toHaveTextContent('Arsenal48%')
  })

  it('reads Under 2.5 from the Over record, and shows a 5 x 5 grid for exact scores', () => {
    const { unmount } = render(<Record data={SAMPLE} place={{ tab: 'goals', option: 'under2.5', band: '70-75' }} />)
    expect(screen.getByRole('link', { name: 'Under 2.5' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { current: true })).toHaveAccessibleName(/^70–75%: said 71\.8%, happened 59\.8%/)
    unmount()
    render(<Record data={SAMPLE} place={{ tab: 'score', option: '2-2' }} />)
    expect(within(screen.getByRole('navigation', { name: 'Outcomes' })).getAllByRole('link')).toHaveLength(25)
    expect(screen.getByRole('button', { name: /^2\.5–5%/ })).toHaveTextContent('+1.1') // 4.0 said, 5.1 happened: a miss
  })

  it('falls back to the first tab and option for an address it does not know', () => {
    render(<Record data={SAMPLE} place={{ tab: 'corners', option: 'x' }} />)
    expect(screen.getByRole('link', { name: '1 home' })).toHaveAttribute('aria-current', 'page')
  })
})
