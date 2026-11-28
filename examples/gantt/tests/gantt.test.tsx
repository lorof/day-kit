import { cleanup, fireEvent, render } from '@testing-library/react'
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
  { id: 'phase', title: 'Phase', start: day(18), end: day(26), allDay: true },
  { id: 'design', title: 'Design', start: day(18), end: day(22), allDay: true, parent: 'phase' },
  {
    id: 'build',
    title: 'Build',
    start: day(22),
    end: day(26),
    allDay: true,
    parent: 'phase',
    after: [{ taskId: 'design' }],
  },
  { id: 'old', title: 'Old', start: day(1), end: day(17), allDay: true },
]

function renderGantt(props: Partial<Parameters<typeof Gantt>[0]> = {}) {
  return render(
    <Gantt tasks={tasks} scale="day" timeZone="UTC" cascade onTasksChange={vi.fn()} {...props} />,
  )
}

describe('Gantt example', () => {
  it('places task bars and a phase summary on the axis', () => {
    const { container } = renderGantt()
    const bars = [...container.querySelectorAll<HTMLElement>('.bar')]
    expect(bars.map((bar) => bar.textContent)).toEqual(['Design', 'Build', 'Old'])
    // Day scale starts today (March 15) at 36 px per day: March 18 is position 3.
    expect(bars[0]?.style.insetInlineStart).toBe('108px')
    expect(bars[0]?.style.width).toBe('144px')
    // "Old" started before the timeline: it is clipped to the first day.
    expect(bars[2]?.style.insetInlineStart).toBe('0px')
    expect(container.querySelector<HTMLElement>('.summary')?.style.width).toBe('288px')
    expect(container.querySelector('.band-cell')?.textContent).toBe('March 2024')
  })

  it('draws dependency arrows and marks the critical chain', () => {
    const { container } = renderGantt()
    const links = [...container.querySelectorAll('.link')]
    expect(links).toHaveLength(1)
    expect(links[0]?.getAttribute('d')).toMatch(/^M 252 54 /)
    expect(links[0]?.hasAttribute('data-critical')).toBe(true)
    const critical = [...container.querySelectorAll('.bar[data-critical]')]
    expect(critical.map((bar) => bar.textContent)).toEqual(['Design', 'Build'])
  })

  it('collapses a phase', () => {
    const { container, getByText } = renderGantt()
    fireEvent.click(getByText('▾'))
    expect([...container.querySelectorAll('.name')].map((name) => name.textContent)).toEqual([
      '▸Phase',
      'Old',
    ])
    expect(container.querySelectorAll('.link')).toHaveLength(0)
  })
})
