import { cleanup, fireEvent, render, screen } from '@testing-library/svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DatePicker from '../src/date-picker.svelte'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('Svelte date picker example', () => {
  it('renders the current month, selects a day and navigates', async () => {
    const onchange = vi.fn()
    const { rerender } = render(DatePicker, { timeZone: 'America/New_York', onchange })
    expect(screen.getByRole('heading').textContent).toBe('March 2024')

    await fireEvent.click(screen.getByRole('button', { name: /March 20, 2024/ }))
    expect(onchange).toHaveBeenLastCalledWith(new Date('2024-03-20T04:00:00Z'))
    expect(
      screen.getByRole('button', { name: /March 20, 2024/ }).getAttribute('aria-pressed'),
    ).toBe('true')

    await fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
    expect(screen.getByRole('heading').textContent).toBe('April 2024')

    // Reactive options: a new time zone prop re-renders with the same civil month.
    await rerender({ timeZone: 'Asia/Tokyo', onchange })
    expect(screen.getByRole('heading').textContent).toBe('April 2024')
  })
})
