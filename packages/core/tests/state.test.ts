import { describe, expect, it, vi } from 'vitest'
import { createCalendar, monthViewFeature, type StateChange } from '../src/index'
import { engine, fixedClock, iso } from './helpers'

const features = [monthViewFeature] as const
const clock = fixedClock('2024-03-15T12:00:00Z')

function create(overrides: Partial<Parameters<typeof createCalendar<typeof features>>[0]> = {}) {
  return createCalendar({ dateEngine: engine, features, clock, ...overrides })
}

describe('uncontrolled state', () => {
  it('initializes from the clock in the configured time zone', () => {
    const calendar = create({ timeZone: 'Asia/Tokyo', clock: fixedClock('2024-03-15T20:00:00Z') })
    // 20:00 UTC is 05:00 on March 16 in Tokyo.
    expect(iso(calendar.getState().date)).toBe('2024-03-15T15:00:00.000Z')
    expect(calendar.getState().view).toBe('month')
  })

  it('uses initialState and resets to it', () => {
    const calendar = create({ initialState: { date: new Date('2024-01-10T00:00:00Z') } })
    calendar.next()
    expect(iso(calendar.getDate())).toBe('2024-02-10T00:00:00.000Z')
    calendar.resetState()
    expect(iso(calendar.getDate())).toBe('2024-01-10T00:00:00.000Z')
  })

  it('keeps snapshots referentially stable until a change', () => {
    const calendar = create()
    const first = calendar.getState()
    expect(calendar.getState()).toBe(first)
    calendar.getMonthModel()
    expect(calendar.getState()).toBe(first)
    calendar.next()
    expect(calendar.getState()).not.toBe(first)
    expect(Object.isFrozen(calendar.getState())).toBe(true)
  })

  it('does not let returned Dates corrupt internal state', () => {
    const calendar = create()
    calendar.getState().date.setTime(0)
    calendar.getDate().setTime(0)
    calendar.next()
    expect(iso(calendar.getDate())).toBe('2024-04-15T00:00:00.000Z')
  })

  it('never mutates consumer Dates', () => {
    const input = new Date('2024-05-20T13:45:00Z')
    const calendar = create({ initialState: { date: input } })
    calendar.goToDate(input)
    calendar.next()
    expect(iso(input)).toBe('2024-05-20T13:45:00.000Z')
  })
})

describe('callbacks', () => {
  it('fires slice callbacks then onStateChange once per transaction', () => {
    const calls: string[] = []
    const calendar = create({
      onDateChange: (date) => calls.push(`date:${iso(date)}`),
      onViewChange: (view) => calls.push(`view:${view}`),
      onStateChange: (state, change) =>
        calls.push(`state:${change.reason}:${change.changed.join(',')}:${iso(state.date)}`),
    })
    calendar.batch(() => {
      calendar.next()
      calendar.next()
      calendar.setView('month')
    })
    expect(calls).toEqual([
      'date:2024-05-15T00:00:00.000Z',
      'state:navigate:date:2024-05-15T00:00:00.000Z',
    ])
  })

  it('does not fire for reads or no-op updates', () => {
    const onStateChange = vi.fn()
    const calendar = create({ onStateChange })
    calendar.getMonthModel()
    calendar.getVisibleRange()
    calendar.getState()
    calendar.setView('month')
    calendar.goToDate(new Date('2024-03-15T18:00:00Z'))
    expect(onStateChange).not.toHaveBeenCalled()
  })

  it('reports visible-range changes only when the range changes', () => {
    const ranges: string[] = []
    const calendar = create({
      weekStartsOn: 1,
      onVisibleRangeChange: (range) => ranges.push(iso(range.period.start)),
    })
    calendar.goToDate(new Date('2024-03-02T00:00:00Z'))
    calendar.next()
    calendar.next()
    calendar.setOptions((previous) => ({ ...previous, locale: 'de-DE' }))
    expect(ranges).toEqual(['2024-04-01T00:00:00.000Z', '2024-05-01T00:00:00.000Z'])
    // A different first weekday changes the rendered grid, so the range is reported again.
    calendar.setOptions((previous) => ({ ...previous, weekStartsOn: 0 }))
    expect(ranges).toHaveLength(3)
  })
})

describe('controlled state', () => {
  it('treats updates to controlled slices as proposals', () => {
    const proposals: Date[] = []
    const controlled = new Date('2024-06-01T00:00:00Z')
    const calendar = create({
      state: { date: controlled },
      onDateChange: (date) => proposals.push(date),
    })
    calendar.next()
    expect(proposals.map(iso)).toEqual(['2024-07-01T00:00:00.000Z'])
    expect(iso(calendar.getDate())).toBe('2024-06-01T00:00:00.000Z')
  })

  it('follows the controlled value fed back through setOptions without new callbacks', () => {
    let calendar = create()
    const onStateChange = vi.fn((state: { date: Date }) => {
      calendar.setOptions((previous) => ({ ...previous, state: { date: state.date } }))
    })
    calendar = create({ state: { date: new Date('2024-06-01T00:00:00Z') }, onStateChange })
    calendar.next()
    calendar.next()
    expect(onStateChange).toHaveBeenCalledTimes(2)
    expect(iso(calendar.getDate())).toBe('2024-08-01T00:00:00.000Z')
  })

  it('continues from the last controlled value when a slice becomes uncontrolled', () => {
    const calendar = create({ state: { date: new Date('2024-06-01T00:00:00Z') } })
    calendar.setOptions((previous) => ({
      ...previous,
      state: { date: new Date('2024-09-01T00:00:00Z') },
    }))
    calendar.setOptions((previous) => ({ ...previous, state: undefined }))
    expect(iso(calendar.getDate())).toBe('2024-09-01T00:00:00.000Z')
    calendar.next()
    expect(iso(calendar.getDate())).toBe('2024-10-01T00:00:00.000Z')
  })

  it('supports partially controlled state', () => {
    const calendar = create({ state: { view: 'month' } })
    calendar.next()
    expect(iso(calendar.getDate())).toBe('2024-04-15T00:00:00.000Z')
    expect(calendar.getState().view).toBe('month')
  })

  it('passes the proposal with the change description', () => {
    const changes: StateChange[] = []
    const calendar = create({
      state: { date: new Date('2024-06-01T00:00:00Z') },
      onStateChange: (_state, change) => changes.push(change),
    })
    calendar.today()
    expect(changes).toEqual([{ changed: ['date'], reason: 'today' }])
  })
})

describe('subscriptions', () => {
  it('notifies subscribers once per committed change and supports selectors', () => {
    const calendar = create()
    const listener = vi.fn()
    const selected = vi.fn()
    const unsubscribe = calendar.subscribe(listener)
    calendar.subscribe((state) => state.view, selected)
    calendar.batch(() => {
      calendar.next()
      calendar.next()
    })
    expect(listener).toHaveBeenCalledTimes(1)
    expect(selected).not.toHaveBeenCalled()
    unsubscribe()
    calendar.next()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('removes subscribers on destroy', () => {
    const calendar = create()
    const listener = vi.fn()
    calendar.subscribe(listener)
    calendar.destroy()
    calendar.next()
    expect(listener).not.toHaveBeenCalled()
  })
})
