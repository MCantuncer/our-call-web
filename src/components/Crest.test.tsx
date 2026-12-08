import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Crest } from './Crest'

describe('Crest', () => {
  it('shows the crest image when the club has one', () => {
    const sutton = { name: 'Sutton United', short: 'Sutton', crest: '/crests/sutton.png', code: 'SUT' }
    const { container } = render(<Crest club={sutton} />)
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/crests/sutton.png')
    expect(container.querySelector('.crest-mono')).toBeNull()
  })

  it('shows the three letters, not an empty frame, when it has none yet', () => {
    const club = { name: 'New Club', short: 'New Club', crest: '', code: 'NEW' }
    const { container } = render(<Crest club={club} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('.crest-mono')?.textContent).toBe('NEW')
  })
})
