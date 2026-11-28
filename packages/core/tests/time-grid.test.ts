import { describe, expect, it } from 'vitest'
import { createCalendar, dayViewFeature, timeGridFeature, weekViewFeature } from '../src/index'
import { engine } from './helpers'

const features = [dayViewFeature, weekViewFeature, timeGridFeature] as const

function column(timeZone: string, isoDate: string, extra: Record<string, unknown> = {}) {
  const calendar = createCalendar({
    dateEngine: engine,
    features,
    timeZone,
    locale: 'en-GB',
    slotDurationMinutes: 60,
    initialState: { date: new Date(`${isoDate}T12:00:00Z`), view: 'day' },
    ...extra,
  })
  const [first] = calendar.getTimeGrid().columns
  if (first === undefined) throw new Error('no column')
  return first
}

const pad = (value: number) => String(value).padStart(2, '0')
/** Wall-clock times of slots as HH:MM (independent of locale formatting). */
const labels = (slots: readonly { wallClock: { hour: number; minute: number } }[]) =>
  slots.map((slot) => `${pad(slot.wallClock.hour)}:${pad(slot.wallClock.minute)}`)
const at = (slots: readonly { wallClock: { hour: number; minute: number } }[], time: string) =>
  slots.find((slot) => labels([slot])[0] === time)

describe('time grid', () => {
  it('builds 24 one-hour slots on a normal day', () => {
    const grid = column('UTC', '2026-06-01')
    expect(grid.slots).toHaveLength(24)
    expect(grid.durationMinutes).toBe(1440)
    expect(grid.slots[9]).toMatchObject({
      offsetMinutes: 540,
      durationMinutes: 60,
      wallClock: { hour: 9, minute: 0 },
    })
  })

  it('skips the nonexistent hour on spring-forward days (America/New_York)', () => {
    const grid = column('America/New_York', '2026-03-08')
    expect(grid.durationMinutes).toBe(23 * 60)
    expect(labels(grid.slots).slice(0, 4)).toEqual(['00:00', '01:00', '03:00', '04:00'])
    expect(new Set(grid.slots.map((slot) => slot.start.getTime())).size).toBe(grid.slots.length)
    expect(grid.transitions.map((date) => date.toISOString())).toEqual(['2026-03-08T07:00:00.000Z'])
  })

  it('repeats the hour on fall-back days with distinct ids', () => {
    const grid = column('America/New_York', '2026-11-01')
    expect(grid.durationMinutes).toBe(25 * 60)
    expect(labels(grid.slots).slice(0, 4)).toEqual(['00:00', '01:00', '01:00', '02:00'])
    expect(grid.slots.filter((slot) => slot.isRepeated)).toHaveLength(2)
    expect(new Set(grid.slots.map((slot) => slot.id)).size).toBe(grid.slots.length)
  })

  it('stays aligned to the wall clock across a 30-minute transition (Australia/Lord_Howe)', () => {
    const spring = column('Australia/Lord_Howe', '2026-10-04')
    expect(spring.durationMinutes).toBe(23.5 * 60)
    const slot = spring.slots.find((candidate) => candidate.wallClock.hour === 1)
    expect(slot).toMatchObject({ durationMinutes: 60, isLengthened: false })
    const afterGap = at(spring.slots, '02:30')
    expect(afterGap).toMatchObject({ durationMinutes: 30, isShortened: true })
    expect(labels(spring.slots).slice(1, 5)).toEqual(['01:00', '02:30', '03:00', '04:00'])

    const fall = column('Australia/Lord_Howe', '2026-04-05')
    expect(fall.durationMinutes).toBe(24.5 * 60)
    expect(labels(fall.slots).slice(1, 5)).toEqual(['01:00', '01:30', '02:00', '03:00'])
    expect(labels(fall.slots.filter((candidate) => candidate.isRepeated))).toEqual(['01:30'])
  })

  it('starts at the first existing instant when midnight does not exist (America/Santiago)', () => {
    const grid = column('America/Santiago', '2026-09-06')
    expect(labels(grid.slots)[0]).toBe('01:00')
    expect(grid.durationMinutes).toBe(23 * 60)
  })

  it.each([
    'UTC',
    'America/New_York',
    'Europe/Berlin',
    'Asia/Tashkent',
    'Asia/Kathmandu',
    'Australia/Lord_Howe',
    'Pacific/Apia',
  ])('tiles each day exactly in %s', (timeZone) => {
    for (const isoDate of [
      '2026-01-15',
      '2026-03-08',
      '2026-03-29',
      '2026-04-05',
      '2026-09-27',
      '2026-10-04',
      '2026-11-01',
    ]) {
      const grid = column(timeZone, isoDate, { slotDurationMinutes: 30 })
      expect(grid.slots[0]?.start.getTime()).toBe(grid.start.getTime())
      expect(grid.slots.at(-1)?.end.getTime()).toBe(grid.end.getTime())
      grid.slots.forEach((slot, index) => {
        const next = grid.slots[index + 1]
        if (next !== undefined) expect(slot.end.getTime()).toBe(next.start.getTime())
        expect(slot.durationMinutes).toBeGreaterThan(0)
        expect(slot.offsetMinutes).toBe((slot.start.getTime() - grid.start.getTime()) / 60_000)
      })
    }
  })

  it('supports partial ranges, partial final slots and fractional offsets', () => {
    const grid = column('Asia/Kathmandu', '2026-06-01', {
      startTime: '08:00',
      endTime: '17:45',
      slotDurationMinutes: 60,
    })
    expect(labels(grid.slots)[0]).toBe('08:00')
    expect(labels(grid.slots).at(-1)).toBe('17:00')
    expect(grid.slots.at(-1)).toMatchObject({ durationMinutes: 45, isShortened: true })
    expect(grid.start.toISOString()).toBe('2026-06-01T02:15:00.000Z')
  })

  it('builds week columns for visible weekdays only', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      weekStartsOn: 1,
      visibleWeekdays: [1, 2, 3, 4, 5],
      initialState: { date: new Date('2026-06-03T12:00:00Z'), view: 'week' },
    })
    expect(calendar.getTimeGrid().columns.map((entry) => entry.dayKey)).toEqual([
      'gregory:2026-06-01',
      'gregory:2026-06-02',
      'gregory:2026-06-03',
      'gregory:2026-06-04',
      'gregory:2026-06-05',
    ])
  })

  it('rejects invalid ranges', () => {
    expect(() => column('UTC', '2026-06-01', { startTime: '18:00', endTime: '08:00' })).toThrow(
      'startTime must be before endTime',
    )
    expect(() => column('UTC', '2026-06-01', { startTime: '25:00' })).toThrow('HH:MM')
  })
})
