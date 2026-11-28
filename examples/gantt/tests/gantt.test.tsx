import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Gantt, type Task } from '../src/gantt'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const day = (n: number) => new Date(Date.UTC(2024, 2, n))
const tasks: Task[] = [
  { id: 'design', title: 'Design', start: day(18), end: day(22), allDay: true },
  { id: 'old', title: 'Old', start: day(1), end: day(17), allDay: true },
]

describe('Gantt example', () => {
  it('places bars on the axis and shows the month band', () => {
    const { container } = render(
      <Gantt tasks={tasks} scale="day" timeZone="UTC" onTaskChange={vi.fn()} />,
    )
    const bars = [...container.querySelectorAll<HTMLElement>('.bar')]
    expect(bars.map((bar) => bar.textContent)).toEqual(['Design', 'Old'])
    // Day scale starts today (March 15) at 36 px per day: March 18 is position 3.
    expect(bars[0]?.style.insetInlineStart).toBe('108px')
    expect(bars[0]?.style.width).toBe('144px')
    // "Old" started before the timeline: it is clipped to the first day.
    expect(bars[1]?.style.insetInlineStart).toBe('0px')
    expect(container.querySelector('.band-cell')?.textContent).toBe('March 2024')
  })
})
