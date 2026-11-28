import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { generateEvents } from '../src/generate-events'
import { upcomingRow, VirtualAgenda, type Row } from '../src/virtual-agenda'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-13T12:00:00Z'))
  // jsdom has no layout: give elements the scroller's size so the virtualizer sees a viewport.
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(640)
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(420)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('virtual agenda example', () => {
  it('sorts 10,000 events by day and renders only the visible rows', () => {
    const events = generateEvents(10_000, new Date('2024-03-13T00:00:00Z'))
    render(<VirtualAgenda events={[...events].reverse()} timeZone="UTC" />)

    const note = screen.getByTestId('rendered').textContent
    expect(note).toMatch(/of \d+ rows \(10000 events, 0 rejected\)/)
    const rendered = Number(/Rendering (\d+)/.exec(note)?.[1])
    expect(rendered).toBeGreaterThan(5)
    expect(rendered).toBeLessThan(40)

    // Input order does not matter: the first day is the earliest one, March 13.
    expect(screen.getAllByRole('heading', { level: 3 })[0]?.textContent).toBe('Wednesday, March 13')
  })

  it('reports invalid events instead of rendering them', () => {
    const broken = {
      id: 'x',
      title: 'Broken',
      start: new Date('2024-03-14T10:00:00Z'),
      end: new Date('2024-03-14T09:00:00Z'),
    }
    render(<VirtualAgenda events={[broken]} timeZone="UTC" />)
    expect(screen.getByTestId('rendered').textContent).toMatch(/0 events, 1 rejected/)
  })
})

describe('upcomingRow', () => {
  it('finds the day header of the first event starting at or after now', () => {
    const at = (iso: string) => new Date(iso)
    const event = (id: string, start: string, end: string): Row => ({
      kind: 'event',
      key: id,
      event: { id, start: at(start), end: at(end) } as never,
    })
    const rows: Row[] = [
      { kind: 'day', key: 'd1', date: at('2024-03-13T08:00:00Z') },
      event('a', '2024-03-13T08:00:00Z', '2024-03-13T18:00:00Z'), // long
      event('b', '2024-03-13T09:00:00Z', '2024-03-13T09:30:00Z'),
      { kind: 'day', key: 'd2', date: at('2024-03-14T10:00:00Z') },
      event('c', '2024-03-14T10:00:00Z', '2024-03-14T11:00:00Z'),
    ]
    expect(upcomingRow(rows, at('2024-03-13T08:30:00Z').getTime())).toBe(0)
    expect(upcomingRow(rows, at('2024-03-13T12:00:00Z').getTime())).toBe(3)
    expect(upcomingRow(rows, at('2025-01-01T00:00:00Z').getTime())).toBe(3)
    expect(upcomingRow([], 0)).toBe(0)
  })
})
