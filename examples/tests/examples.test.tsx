import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ControlledCalendar } from '../src/controlled'
import { DatePicker } from '../src/date-picker'
import { WeekScheduler, type Appointment } from '../src/event-calendar'
import { hebrewYearOverview } from '../src/international'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('DatePicker example', () => {
  it('renders the current month, selects a day and navigates', () => {
    const onChange = vi.fn()
    render(<DatePicker onChange={onChange} />)
    expect(screen.getByRole('heading').textContent).toBe('March 2024')

    fireEvent.click(screen.getByRole('button', { name: /March 20, 2024/ }))
    // Midnight in New York (EDT, UTC-4), as a native Date.
    expect(onChange).toHaveBeenLastCalledWith(new Date('2024-03-20T04:00:00Z'), expect.anything())
    expect(
      screen.getByRole('button', { name: /March 20, 2024/ }).getAttribute('aria-pressed'),
    ).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading').textContent).toBe('April 2024')
  })
})

describe('international example', () => {
  it('lists the 13 months of the Hebrew leap year 5784 in Hebrew', () => {
    const overview = hebrewYearOverview(new Date('2024-03-15T12:00:00Z'))
    expect(overview.months).toHaveLength(13)
    expect(new Set(overview.months).size).toBe(13)
    expect(overview.title).toBe('5784')
    for (const month of overview.months) expect(month).toMatch(/[֐-׿]/u)
  })
})

describe('WeekScheduler example', () => {
  const events: Appointment[] = [
    {
      id: 'standup',
      title: 'Standup',
      startsAt: new Date('2024-03-13T05:00:00Z'), // 10:00 in Tashkent
      endsAt: new Date('2024-03-13T06:00:00Z'),
      allDay: false,
    },
    {
      id: 'offsite',
      title: 'Offsite',
      startsAt: new Date('2024-03-11T00:00:00Z'),
      endsAt: new Date('2024-03-11T00:00:00Z'),
      allDay: true,
    },
  ]

  it('lays out timed and all-day events and reports changes without mutating data', () => {
    const onEventChange = vi.fn()
    const onEventCreate = vi.fn()
    render(
      <WeekScheduler events={events} onEventChange={onEventChange} onEventCreate={onEventCreate} />,
    )
    expect(screen.getByText('Offsite')).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: 'Standup' }))
    expect(onEventChange).toHaveBeenCalledOnce()
    const change = onEventChange.mock.calls[0]?.[0] as { proposed: { start: Date } }
    expect(change.proposed.start).toEqual(new Date('2024-03-14T05:00:00Z'))
    expect(events[0]?.startsAt).toEqual(new Date('2024-03-13T05:00:00Z'))

    // The week starts on Sunday in en-US; the grid starts at 08:00 Tashkent (03:00 UTC).
    fireEvent.click(screen.getAllByRole('button', { name: /^New event at/ })[0] as HTMLElement)
    expect(onEventCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        start: new Date('2024-03-10T03:00:00Z'),
        end: new Date('2024-03-10T03:30:00Z'),
        allDay: false,
      }),
    )
  })
})

describe('ControlledCalendar example', () => {
  it('navigates and switches views through React state', () => {
    render(<ControlledCalendar initialDate={new Date('2024-03-15T00:00:00Z')} />)
    expect(screen.getByRole('heading').textContent).toBe('March 2024')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('heading').textContent).toBe('April 2024')
    fireEvent.click(screen.getByRole('button', { name: 'Toggle view' }))
    expect(screen.getByRole('heading').textContent).toMatch(/Apr/)
  })
})
