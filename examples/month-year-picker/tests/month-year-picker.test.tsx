import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MonthYearPicker } from '../src/month-year-picker'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('month and year picker example', () => {
  it('jumps to another year through the years page and selects a month', () => {
    const onChange = vi.fn()
    render(<MonthYearPicker timeZone="UTC" onChange={onChange} />)
    expect(screen.getAllByRole('button', { name: /^[A-Z][a-z]{2}$/ })).toHaveLength(12)

    fireEvent.click(screen.getByRole('button', { name: '2024' }))
    // Pages of 12 years, aligned to multiples of 12.
    expect(screen.getByRole('heading').textContent).toMatch(/^2016\s*–\s*2027$/u)
    fireEvent.click(screen.getByRole('button', { name: '2021' }))

    expect(screen.getByRole('button', { name: '2021' })).toBeDefined() // the title, back in months
    fireEvent.click(screen.getByRole('button', { name: 'Jul' }))
    expect(onChange).toHaveBeenLastCalledWith(new Date('2021-07-01T00:00:00Z'), expect.anything())
    expect(screen.getByRole('button', { name: 'Jul' }).getAttribute('aria-pressed')).toBe('true')
  })
})
