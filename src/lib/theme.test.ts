import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, savedTheme } from './theme'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('theme', () => {
  it('is dark until light is chosen', () => {
    expect(savedTheme()).toBe('dark')
    applyTheme('light')
    expect(savedTheme()).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('still switches when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(savedTheme()).toBe('dark')
  })
})
