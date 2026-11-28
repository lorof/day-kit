import type { RangeSelection } from '@day-kit/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RangePicker } from '../src/range-picker'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-13T12:00:00Z')) // a Wednesday
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const day = (name: RegExp) => screen.getByRole('button', { name })

describe('range picker example', () => {
  it('shows two months, enforces bounds and previews the range', () => {
    const onChange = vi.fn<(range: RangeSelection | null) => void>()
    render(
      <RangePicker timeZone="UTC" minDate={new Date('2024-03-13T00:00:00Z')} onChange={onChange} />,
    )
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'March 2024',
      'April 2024',
    ])
    expect(day(/March 12, 2024/).hasAttribute('disabled')).toBe(true) // before minDate
    expect(day(/March 16, 2024/).hasAttribute('disabled')).toBe(true) // Saturday
    expect(screen.getByRole('button', { name: 'Previous month' }).hasAttribute('disabled')).toBe(
      true,
    )

    fireEvent.click(day(/March 14, 2024/))
    fireEvent.mouseEnter(day(/March 19, 2024/))
    expect(day(/March 18, 2024/).hasAttribute('data-in-range')).toBe(true)

    fireEvent.click(day(/April 2, 2024/)) // 20 days: longer than maxRangeLength, ignored
    fireEvent.click(day(/March 20, 2024/))
    expect(onChange).toHaveBeenLastCalledWith(
      { start: new Date('2024-03-14T00:00:00Z'), end: new Date('2024-03-20T00:00:00Z') },
      expect.anything(),
    )
  })
})
