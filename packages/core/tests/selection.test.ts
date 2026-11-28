import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  monthViewFeature,
  type CalendarSystem,
  type DayCell,
  type StateChange,
} from '../src/index'
import { engine, fixedClock, iso } from './helpers'

const features = [monthViewFeature] as const

/** A mode chosen at runtime (widens the inferred selection type). */
function initialMode(): 'single' | 'multiple' {
  return 'single'
}
const clock = fixedClock('2024-03-15T12:00:00Z')
const day = (value: string) => new Date(`${value}T00:00:00Z`)
const days = (dates: readonly Date[]) => dates.map((date) => iso(date).slice(0, 10))

function cells(calendar: {
  getMonthModel: () => { weeks: readonly { days: readonly DayCell[] }[] }
}) {
  return calendar.getMonthModel().weeks.flatMap((week) => week.days)
}

describe('single selection', () => {
  it('selects, toggles and respects required selection', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'single',
    })
    expect(calendar.getSelection()).toBeNull()
    calendar.select(new Date('2024-03-10T15:30:00Z'))
    expect(iso(calendar.getSelection() ?? new Date(0))).toBe('2024-03-10T00:00:00.000Z')
    calendar.select(day('2024-03-10'))
    expect(calendar.getSelection()).toBeNull()

    const required = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'single',
      selectionRequired: true,
    })
    required.select(day('2024-03-10'))
    required.select(day('2024-03-10'))
    required.clearSelection()
    expect(iso(required.getSelection() ?? new Date(0))).toBe('2024-03-10T00:00:00.000Z')
  })

  it('ignores disabled days from the predicate, bounds and skipped days', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'single',
      minDate: day('2024-03-05'),
      isDateDisabled: (_date, { isWeekend, fields }) => isWeekend && fields.dayOfWeek === 0,
    })
    calendar.select(day('2024-03-03'))
    calendar.select(day('2024-03-10'))
    expect(calendar.getSelection()).toBeNull()
    expect(calendar.isSelectable(day('2024-03-11'))).toBe(true)
    expect(cells(calendar).find((cell) => cell.dayKey === 'gregory:2024-03-10')?.isDisabled).toBe(
      true,
    )

    const apia = createCalendar({
      dateEngine: engine,
      features,
      selectionMode: 'single',
      timeZone: 'Pacific/Apia',
      initialState: { date: new Date('2011-12-15T00:00:00Z') },
    })
    const skipped = cells(apia).find((cell) => cell.dayKey === 'gregory:2011-12-30')
    skipped?.select()
    expect(apia.getSelection()).toBeNull()
  })

  it('reports changes through onSelectionChange and onStateChange once', () => {
    const calls: string[] = []
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'single',
      onSelectionChange: (value, change) =>
        calls.push(`${change.reason}:${value === null ? 'null' : iso(value)}`),
      onStateChange: (_state, change) => calls.push(`state:${change.changed.join(',')}`),
    })
    calendar.select(day('2024-03-20'))
    expect(calls).toEqual(['select:2024-03-20T00:00:00.000Z', 'state:selection'])
  })
})

describe('multiple selection', () => {
  it('toggles, sorts and limits selections', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'multiple',
      maxSelections: 2,
    })
    calendar.select(day('2024-03-20'))
    calendar.select(day('2024-03-02'))
    calendar.select(day('2024-03-25'))
    expect(days(calendar.getSelection())).toEqual(['2024-03-02', '2024-03-20'])
    calendar.select(day('2024-03-20'))
    expect(days(calendar.getSelection())).toEqual(['2024-03-02'])
    calendar.deselect(day('2024-03-02'))
    expect(calendar.getSelection()).toEqual([])
  })

  it('keeps the last value when selection is required', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'multiple',
      selectionRequired: true,
    })
    calendar.select(day('2024-03-20'))
    calendar.select(day('2024-03-20'))
    expect(days(calendar.getSelection())).toEqual(['2024-03-20'])
  })
})

describe('range selection', () => {
  const base = { dateEngine: engine, features, clock, selectionMode: 'range' } as const

  it('starts, completes, swaps and restarts ranges', () => {
    const calendar = createCalendar(base)
    calendar.select(day('2024-03-10'))
    expect(calendar.getSelection()).toEqual({ start: day('2024-03-10'), end: null })
    calendar.select(day('2024-03-04'))
    expect(calendar.getSelection()).toEqual({ start: day('2024-03-04'), end: day('2024-03-10') })
    calendar.select(day('2024-03-20'))
    expect(calendar.getSelection()).toEqual({ start: day('2024-03-20'), end: null })
  })

  it('exposes start, end, in-range and preview flags', () => {
    const calendar = createCalendar(base)
    calendar.select(day('2024-03-10'))
    calendar.setRangePreview(day('2024-03-12'))
    const byKey = new Map(cells(calendar).map((cell) => [cell.dayKey, cell]))
    expect(byKey.get('gregory:2024-03-10')).toMatchObject({
      isRangeStart: true,
      isSelected: true,
      isRangePreview: false,
    })
    expect(byKey.get('gregory:2024-03-11')).toMatchObject({
      isRangePreview: true,
      isSelected: false,
    })
    expect(byKey.get('gregory:2024-03-13')?.isRangePreview).toBe(false)

    byKey.get('gregory:2024-03-12')?.select()
    expect(calendar.getState().rangePreview).toBeNull()
    const after = new Map(cells(calendar).map((cell) => [cell.dayKey, cell]))
    expect(after.get('gregory:2024-03-11')).toMatchObject({
      isInRange: true,
      isSelected: true,
      isRangePreview: false,
    })
    expect(after.get('gregory:2024-03-12')).toMatchObject({ isRangeEnd: true, isInRange: true })
  })

  it('counts range length in calendar days across DST', () => {
    const calendar = createCalendar({ ...base, timeZone: 'America/New_York', maxRangeLength: 3 })
    const start = new Date('2026-03-07T05:00:00Z')
    calendar.select(start)
    calendar.select(new Date('2026-03-10T04:00:00Z'))
    expect(calendar.getSelection()?.end).toBeNull()
    calendar.select(new Date('2026-03-09T04:00:00Z'))
    expect(calendar.getSelection()?.end?.toISOString()).toBe('2026-03-09T04:00:00.000Z')
  })

  it('enforces the minimum range length', () => {
    const calendar = createCalendar({ ...base, minRangeLength: 3 })
    calendar.select(day('2024-03-10'))
    calendar.select(day('2024-03-11'))
    expect(calendar.getSelection()?.end).toBeNull()
    calendar.select(day('2024-03-12'))
    expect(calendar.getSelection()?.end).toEqual(day('2024-03-12'))
  })

  it('applies the disabled-date policy', () => {
    const isDateDisabled = (date: Date) => date.getTime() === day('2024-03-12').getTime()
    const allow = createCalendar({ ...base, isDateDisabled })
    allow.select(day('2024-03-10'))
    allow.select(day('2024-03-14'))
    expect(allow.getSelection()?.end).toEqual(day('2024-03-14'))

    const reject = createCalendar({ ...base, isDateDisabled, rangeDisabledPolicy: 'reject' })
    reject.select(day('2024-03-10'))
    reject.select(day('2024-03-14'))
    expect(reject.getSelection()).toEqual({ start: day('2024-03-10'), end: null })

    const truncate = createCalendar({ ...base, isDateDisabled, rangeDisabledPolicy: 'truncate' })
    truncate.select(day('2024-03-10'))
    truncate.select(day('2024-03-14'))
    expect(truncate.getSelection()).toEqual({ start: day('2024-03-10'), end: day('2024-03-11') })
    truncate.select(day('2024-03-14'))
    truncate.select(day('2024-03-10'))
    expect(truncate.getSelection()).toEqual({ start: day('2024-03-13'), end: day('2024-03-14') })
  })

  it('selects ranges across month boundaries', () => {
    const calendar = createCalendar(base)
    calendar.select(day('2024-03-28'))
    calendar.next()
    calendar.select(day('2024-04-03'))
    // The en-US April 2024 grid starts on Sunday, March 31.
    const april = cells(calendar)
      .filter((cell) => cell.isInRange)
      .map((cell) => cell.fields.day)
    expect(april).toEqual([31, 1, 2, 3])
  })
})

describe('granularity', () => {
  it('selects months and reinterprets them in another calendar', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'single',
      selectionGranularity: 'month',
    })
    calendar.select(day('2024-03-15'))
    expect(iso(calendar.getSelection() ?? new Date(0))).toBe('2024-03-01T00:00:00.000Z')
    expect(cells(calendar).filter((cell) => cell.isSelected).length).toBe(31)
    calendar.setOptions((previous) => ({ ...previous, calendarSystem: 'hebrew' }))
    // 2024-03-01 lies in Adar I 5784, which began on 2024-02-10.
    expect(iso(calendar.getSelection() ?? new Date(0))).toBe('2024-02-10T00:00:00.000Z')
    expect(calendar.isSelected(day('2024-03-05'))).toBe(true)
  })

  it('selects years and counts range length in years', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'range',
      selectionGranularity: 'year',
      maxRangeLength: 2,
    })
    calendar.select(day('2024-06-01'))
    calendar.select(day('2026-01-01'))
    expect(calendar.getSelection()?.end).toBeNull()
    calendar.select(day('2025-12-31'))
    expect(calendar.getSelection()).toEqual({ start: day('2024-01-01'), end: day('2025-01-01') })
  })
})

describe('switching policies', () => {
  it('keeps day selections when the calendar system changes', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'multiple',
    })
    calendar.select(day('2024-03-10'))
    calendar.select(day('2024-03-11'))
    const before = calendar.getSelection().map((date) => date.getTime())
    calendar.setOptions((previous) => ({ ...previous, calendarSystem: 'persian' }))
    expect(calendar.getSelection().map((date) => date.getTime())).toEqual(before)
  })

  it('keeps the civil days when the time zone changes', () => {
    const changes: StateChange[] = []
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'range',
      onSelectionChange: (_value, change) => changes.push(change),
    })
    calendar.select(day('2024-03-10'))
    calendar.select(day('2024-03-12'))
    calendar.setOptions((previous) => ({ ...previous, timeZone: 'Asia/Tashkent' }))
    expect(calendar.getSelection()).toEqual({
      start: new Date('2024-03-09T19:00:00Z'),
      end: new Date('2024-03-11T19:00:00Z'),
    })
    expect(changes.at(-1)?.reason).toBe('time-zone-change')
  })

  it('clears the selection when the mode changes', () => {
    const reasons: string[] = []
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: initialMode(),
      onSelectionChange: (_value, change) => reasons.push(change.reason),
    })
    calendar.select(day('2024-03-10'))
    calendar.setOptions((previous) => ({ ...previous, selectionMode: 'multiple' }))
    expect(calendar.getSelection()).toEqual([])
    calendar.setOptions((previous) => ({ ...previous, selectionMode: 'single' }))
    expect(calendar.getSelection()).toBeNull()
    expect(reasons).toEqual(['select', 'selection-mode-change', 'selection-mode-change'])
  })
})

describe('controlled selection', () => {
  it('proposes changes without committing them', () => {
    const proposals: (Date | null)[] = []
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      clock,
      selectionMode: 'single',
      state: { selection: day('2024-03-01') },
      onSelectionChange: (value) => proposals.push(value),
    })
    calendar.select(day('2024-03-05'))
    expect(proposals).toEqual([day('2024-03-05')])
    expect(calendar.getSelection()).toEqual(day('2024-03-01'))
    expect(cells(calendar).find((cell) => cell.isSelected)?.dayKey).toBe('gregory:2024-03-01')
  })
})

describe('selection properties', () => {
  it('range selections stay ordered and previous snapshots are never mutated', () => {
    const offsets = fc.array(fc.integer({ min: -60, max: 60 }), { maxLength: 12 })
    fc.assert(
      fc.property(
        offsets,
        fc.constantFrom<CalendarSystem>('gregory', 'hebrew', 'persian', 'chinese', 'coptic'),
        (steps, calendarSystem) => {
          const calendar = createCalendar({
            dateEngine: engine,
            features,
            clock,
            calendarSystem,
            selectionMode: 'range',
            maxRangeLength: 40,
          })
          for (const offset of steps) {
            const before = calendar.getState()
            const frozen = JSON.stringify(before)
            calendar.select(new Date(Date.UTC(2024, 2, 15 + offset)))
            expect(JSON.stringify(before)).toBe(frozen)
            const selection = calendar.getSelection()
            if (selection?.end) {
              expect(selection.end.getTime()).toBeGreaterThanOrEqual(selection.start.getTime())
              const length =
                Math.round((selection.end.getTime() - selection.start.getTime()) / 86_400_000) + 1
              expect(length).toBeLessThanOrEqual(40)
            }
          }
        },
      ),
      { seed: 20261128, numRuns: 100 },
    )
  })
})
