import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeekScheduler, type Appointment } from '../src/week-scheduler'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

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

describe('week scheduler example', () => {
  it('lays out timed and all-day events and reports changes without mutating data', () => {
    const onEventChange = vi.fn()
    const onEventCreate = vi.fn()
    render(
      <WeekScheduler
        events={events}
        timeZone="Asia/Tashkent"
        onEventChange={onEventChange}
        onEventCreate={onEventCreate}
      />,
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

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }))
    expect(screen.getByRole('heading').textContent).toMatch(/Mar 17/)
  })
})
