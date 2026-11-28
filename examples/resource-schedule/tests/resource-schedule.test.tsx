import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ResourceSchedule, type Booking } from '../src/resource-schedule'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const at = (hour: number, minute = 0) => new Date(Date.UTC(2024, 2, 15, hour, minute))
const bookings: Booking[] = [
  { id: '1', room: 'Atlas', title: 'Review', start: at(10), end: at(12) },
  { id: '2', room: 'Atlas', title: 'Sync', start: at(11), end: at(12, 30) },
  { id: '3', room: 'Cosmos', title: 'All hands', start: at(16), end: at(17) },
]

describe('resource schedule example', () => {
  it('lays out each room in its own lanes on the hour scale', () => {
    const { container } = render(
      <ResourceSchedule rooms={['Atlas', 'Cosmos']} bookings={bookings} timeZone="UTC" />,
    )
    expect(container.querySelectorAll('.band .tick')).toHaveLength(24)
    const rows = [...container.querySelectorAll<HTMLElement>('.row')]
    expect(rows[0]?.style.height).toBe('64px') // two lanes: the bookings overlap
    expect(rows[1]?.style.height).toBe('36px') // one lane
    const review = [...container.querySelectorAll<HTMLElement>('.bar')].find(
      (bar) => bar.textContent === 'Review',
    )
    expect(review?.style.insetInlineStart).toBe('640px') // 10:00 at 64 px per hour
  })
})
