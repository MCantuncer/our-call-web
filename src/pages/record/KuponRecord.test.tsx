import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import kuponFile from '../../../e2e/fixtures/kupon-matchday.json'
import type { MatchdayData } from '../../lib/football'
import { SAMPLE } from '../../lib/sample'
import { KuponRecord } from './KuponRecord'

const file = () => structuredClone(kuponFile) as unknown as MatchdayData
const NOW = Date.parse('2026-12-08T12:00:00Z')

describe('Kupon record', () => {
  it('shows each target, the blind seasons first, said against happened, and signs only a miss', () => {
    render(<KuponRecord data={file()} now={NOW} />)
    const five = screen.getByRole('list', { name: 'Kupon 5+' })
    const rows = within(five).getAllByRole('listitem')
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      '2021–26: said 11.4%, happened 10.1%, 634 Kupons, on the mark',
      '2014–21: said 11.5%, happened 11.7%, 854 Kupons, on the mark',
    ])
    const twelve = within(screen.getByRole('list', { name: 'Kupon 12+' })).getAllByRole('listitem')
    // 4.1% said, 5.4% happened: past the 1-point window at that size, so it is signed (happened more often).
    expect(twelve[1]).toHaveAccessibleName('2014–21: said 4.1%, happened 5.4%, 669 Kupons, off by 1.3 points')
    expect(twelve[1]).toHaveTextContent('+1.3')
  })

  it("puts the site's own settled Kupons on top, too early until there are enough", () => {
    const data = file()
    const k = data.kupons!.find((x) => x.target === 5)!
    for (const leg of k.legs) leg.result = { ft: [0, 3], ht: [0, 1] }
    render(<KuponRecord data={data} now={NOW} />)
    const top = within(screen.getByRole('list', { name: 'Kupon 5+' })).getAllByRole('listitem')[0]
    expect(top).toHaveAccessibleName(/^Live: said \d+\.\d%, happened 0\.0%, 1 Kupon, too early$/)
  })

  it('stays away from a file without the replay record', () => {
    const { container } = render(<KuponRecord data={SAMPLE} now={NOW} />)
    expect(container).toBeEmptyDOMElement()
  })
})
