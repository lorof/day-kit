import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InternationalCalendar, setups } from '../src/international-calendar'
import { hebrewYearOverview } from '../src/year-overview'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function setup(label: string) {
  const found = setups.find((item) => item.label === label)
  if (found === undefined) throw new Error(label)
  return found
}

describe('international calendar example', () => {
  it('renders the Hebrew leap month Adar I right-to-left', () => {
    vi.setSystemTime(new Date('2024-02-20T12:00:00Z')) // 11 Adar I 5784
    const { container } = render(<InternationalCalendar setup={setup('Hebrew')} />)
    expect(container.firstElementChild?.getAttribute('dir')).toBe('rtl')
    expect(screen.getByText(/M05L \(leap month\)/)).toBeDefined()
    expect(screen.getByText(/13 months this year/)).toBeDefined()
  })

  it('renders the Japanese era year and starts left-to-right', () => {
    const { container } = render(<InternationalCalendar setup={setup('Japanese')} />)
    expect(container.firstElementChild?.getAttribute('dir')).toBe('ltr')
    expect(screen.getByRole('heading').textContent).toMatch(/令和6年/u)
  })

  it('lists the 13 months of the Hebrew leap year 5784 in Hebrew', () => {
    const overview = hebrewYearOverview(new Date('2024-03-15T12:00:00Z'))
    expect(overview.title).toBe('5784')
    expect(overview.months).toHaveLength(13)
    expect(new Set(overview.months).size).toBe(13)
    for (const month of overview.months) expect(month).toMatch(/[֐-׿]/u)
  })
})
