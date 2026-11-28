import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DatePicker } from '../src/date-picker'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('date picker example', () => {
  it('renders the current month, selects a day and navigates', () => {
    const onChange = vi.fn()
    render(<DatePicker timeZone="America/New_York" onChange={onChange} />)
    expect(screen.getByRole('heading').textContent).toBe('March 2024')

    fireEvent.click(screen.getByRole('button', { name: /March 20, 2024/ }))
    // Midnight in New York (EDT, UTC-4), as a native Date.
    expect(onChange).toHaveBeenLastCalledWith(new Date('2024-03-20T04:00:00Z'), expect.anything())
    expect(
      screen.getByRole('button', { name: /March 20, 2024/ }).getAttribute('aria-pressed'),
    ).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('heading').textContent).toBe('April 2024')
  })
})
