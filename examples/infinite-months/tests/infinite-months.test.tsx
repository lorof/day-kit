import type { RangeSelection } from '@day-kit/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InfiniteMonths, monthCount } from '../src/infinite-months'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-13T12:00:00Z'))
  // jsdom has no layout: give elements the scroller's size so the virtualizer sees a viewport.
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('infinite months example', () => {
  it('renders only the visible months of a 100-year list and selects across months', () => {
    const onChange = vi.fn<(range: RangeSelection | null) => void>()
    render(<InfiniteMonths timeZone="UTC" onChange={onChange} />)

    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings.slice(0, 2)).toEqual(['March 2024', 'April 2024'])
    expect(headings.length).toBeLessThan(5)
    expect(screen.getByTestId('rendered').textContent).toMatch(
      new RegExp(`of ${String(monthCount)} months`),
    )

    expect(screen.getByRole('button', { name: /March 12, 2024/ }).hasAttribute('disabled')).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('button', { name: /March 30, 2024/ }))
    fireEvent.mouseEnter(screen.getByRole('button', { name: /April 2, 2024/ }))
    expect(
      screen.getByRole('button', { name: /April 1, 2024/ }).hasAttribute('data-in-range'),
    ).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /April 2, 2024/ }))
    expect(onChange).toHaveBeenLastCalledWith(
      { start: new Date('2024-03-30T00:00:00Z'), end: new Date('2024-04-02T00:00:00Z') },
      expect.anything(),
    )
  })
})
