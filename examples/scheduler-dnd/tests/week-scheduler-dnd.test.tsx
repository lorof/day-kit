import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WeekSchedulerDnd, type Appointment } from '../src/week-scheduler-dnd'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

// Pointer dragging is verified in a real browser; jsdom has no layout. This checks the render.
describe('drag-and-drop scheduler example', () => {
  it('renders the week with draggable events and resize handles', () => {
    const events: Appointment[] = [
      {
        id: 'a',
        title: 'Standup',
        startsAt: new Date('2024-03-13T09:00:00Z'),
        endsAt: new Date('2024-03-13T10:00:00Z'),
      },
    ]
    const { container } = render(
      <WeekSchedulerDnd events={events} timeZone="UTC" onEventChange={vi.fn()} />,
    )
    expect(screen.getByRole('heading').textContent).toMatch(/Mar 10/)
    expect(screen.getByText('Standup')).toBeDefined()
    expect(container.querySelectorAll('.column')).toHaveLength(7)
    expect(container.querySelectorAll('.resize-handle')).toHaveLength(1)
    expect(container.querySelector('.preview')).toBeNull()
  })
})
