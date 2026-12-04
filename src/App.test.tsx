import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import App from './App'

afterEach(() => {
  window.location.hash = ''
})

describe('App', () => {
  it('loads the lines, then opens on the matchday, with the section marked in both navs', async () => {
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading the lines')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Matchday')
    const current = screen.getAllByRole('link', { current: 'page' })
    expect(current).toHaveLength(2)
    current.forEach((a) => expect(a).toHaveTextContent('Matchday'))
  })

  it('follows the address to another section', async () => {
    render(<App />)
    await screen.findByRole('heading', { level: 1 })
    act(() => {
      window.location.hash = '#record'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Record')
  })

  it('switches the theme from the top bar', () => {
    render(<App />)
    act(() => screen.getByRole('button', { name: 'Switch to the light theme' }).click())
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to the dark theme' })).toBeInTheDocument()
  })
})
