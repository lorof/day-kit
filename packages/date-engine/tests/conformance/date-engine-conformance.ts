import { describe, expect, it } from 'vitest'
import {
  AmbiguousLocalTimeError,
  CalendarSystemNotSupportedError,
  DateRangeError,
  InvalidCalendarFieldsError,
  InvalidTimeZoneError,
  NonexistentLocalTimeError,
  addMilliseconds,
  instantFromDate,
  type CalendarDate,
  type CalendarSystem,
  type DateEngine,
  type Instant,
} from '../../src/index'
import {
  calendarReferenceDates,
  dayLengthReferences,
  monthCountReferences,
  transitionReferences,
} from './reference-data'

export interface DateEngineConformanceOptions {
  readonly name: string
  readonly createEngine: () => DateEngine
  /** The exact calendar systems the engine must report as supported. */
  readonly expectedCalendarSystems: readonly CalendarSystem[]
  /**
   * Reference fixtures (by `source`) known to differ for this backend.
   * Each entry must be documented in docs/calendar-systems.md.
   */
  readonly knownDeviations?: readonly string[]
}

const hour = 3_600_000

export function instant(iso: string): Instant {
  return instantFromDate(new Date(iso))
}

export function isoString(engine: DateEngine, date: CalendarDate): string {
  const { year, month, day } = engine.toIsoDate(date)
  const paddedYear = year < 0 ? `-${String(-year).padStart(6, '0')}` : String(year).padStart(4, '0')
  return `${paddedYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function fromIso(
  engine: DateEngine,
  iso: string,
  calendarSystem: CalendarSystem,
): CalendarDate {
  const [year, month, day] = iso.split('-').map(Number)
  if (year === undefined || month === undefined || day === undefined)
    throw new Error(`Bad ISO date ${iso}`)
  return engine.fromIsoDate({ year, month, day }, calendarSystem)
}

/**
 * Backend-independent behaviour every `DateEngine` must satisfy.
 * Uses only the public contract: no Temporal objects.
 */
export function describeDateEngineConformance(options: DateEngineConformanceOptions): void {
  const engine = options.createEngine()
  const supports = (calendarSystem: CalendarSystem): boolean =>
    options.expectedCalendarSystems.includes(calendarSystem)
  const deviations = new Set(options.knownDeviations)

  describe(`date engine conformance: ${options.name}`, () => {
    describe('capabilities', () => {
      it('reports exactly the expected calendar systems', () => {
        expect([...engine.getSupportedCalendarSystems()].sort()).toEqual(
          [...options.expectedCalendarSystems].sort(),
        )
      })

      it('rejects unsupported and unknown calendar systems with a descriptive error', () => {
        expect(() => engine.requireCalendarSystem('klingon')).toThrow(
          CalendarSystemNotSupportedError,
        )
        expect(() =>
          engine.toCalendarDate(
            instant('2024-01-01T00:00:00Z'),
            'UTC',
            'klingon' as CalendarSystem,
          ),
        ).toThrow(/not supported by the/)
        if (!supports('hebrew')) {
          expect(() => engine.fromIsoDate({ year: 2024, month: 1, day: 1 }, 'hebrew')).toThrow(
            CalendarSystemNotSupportedError,
          )
        }
      })

      it('canonicalizes and validates time zones', () => {
        expect(engine.canonicalizeTimeZone('asia/tashkent')).toBe('Asia/Tashkent')
        expect(() => engine.canonicalizeTimeZone('Mars/Olympus_Mons')).toThrow(InvalidTimeZoneError)
      })
    })

    describe('instants and civil days', () => {
      it('maps an instant to the civil day of the configured time zone', () => {
        const value = instant('2024-03-10T03:30:00Z')
        expect(isoString(engine, engine.toCalendarDate(value, 'UTC', 'gregory'))).toBe('2024-03-10')
        expect(isoString(engine, engine.toCalendarDate(value, 'America/New_York', 'gregory'))).toBe(
          '2024-03-09',
        )
        expect(isoString(engine, engine.toCalendarDate(value, 'Asia/Tashkent', 'gregory'))).toBe(
          '2024-03-10',
        )
      })

      it.each(dayLengthReferences)(
        'day $isoDate in $timeZone starts at $start and lasts $hours h',
        (ref) => {
          const date = fromIso(engine, ref.isoDate, 'gregory')
          const start = engine.getDayStart(date, ref.timeZone)
          const next = engine.getDayStart(engine.add(date, { days: 1 }), ref.timeZone)
          expect(start.isSkipped).toBe(false)
          expect(new Date(start.instant).toISOString()).toBe(ref.start)
          expect((next.instant - start.instant) / hour).toBe(ref.hours)
        },
      )

      it('detects the skipped civil day 2011-12-30 in Pacific/Apia', () => {
        const skipped = engine.getDayStart(fromIso(engine, '2011-12-30', 'gregory'), 'Pacific/Apia')
        const nextDay = engine.getDayStart(fromIso(engine, '2011-12-31', 'gregory'), 'Pacific/Apia')
        expect(skipped.isSkipped).toBe(true)
        expect(skipped.instant).toBe(nextDay.instant)
        expect(
          engine.getDayStart(fromIso(engine, '2011-12-29', 'gregory'), 'Pacific/Apia').isSkipped,
        ).toBe(false)
      })

      it('reports wall-clock fields and fractional offsets', () => {
        const fields = engine.toZonedFields(
          instant('2026-06-01T00:00:00Z'),
          'Asia/Kathmandu',
          'gregory',
        )
        expect(fields.time).toEqual({ hour: 5, minute: 45, second: 0, millisecond: 0 })
        expect(fields.offsetMilliseconds).toBe(5.75 * hour)
        expect(
          engine.getOffsetMilliseconds(instant('2026-06-01T00:00:00Z'), 'Australia/Lord_Howe'),
        ).toBe(10.5 * hour)
      })

      it('throws DateRangeError beyond the Date range', () => {
        const lastDay = engine.fromIsoDate({ year: 275760, month: 9, day: 13 }, 'gregory')
        expect(new Date(engine.getDayStart(lastDay, 'UTC').instant).toISOString()).toBe(
          '+275760-09-13T00:00:00.000Z',
        )
        expect(() => engine.getDayStart(engine.add(lastDay, { days: 1 }), 'UTC')).toThrow(
          DateRangeError,
        )
      })
    })

    describe('calendar reference dates', () => {
      const applicable = calendarReferenceDates.filter((ref) => supports(ref.calendarSystem))
      it.each(applicable)('$calendarSystem: $source is $iso', (ref) => {
        if (deviations.has(ref.source)) return
        const date = engine.createDate(ref.input, ref.calendarSystem)
        expect(isoString(engine, date)).toBe(ref.iso)
        const back = fromIso(engine, ref.iso, ref.calendarSystem)
        expect(engine.equals(back, date)).toBe(true)
        const fields = engine.getDateFields(back)
        expect(fields.calendarSystem).toBe(ref.calendarSystem)
        expect(fields.day).toBe(ref.input.day)
        if (ref.input.monthCode !== undefined) expect(fields.monthCode).toBe(ref.input.monthCode)
        if (ref.era !== undefined) expect(fields.era).toBe(ref.era)
        if (ref.eraYear !== undefined) expect(fields.eraYear).toBe(ref.eraYear)
      })

      it.each(monthCountReferences.filter((ref) => supports(ref.calendarSystem)))(
        '$calendarSystem year containing $isoDateInYear has $monthsInYear months',
        (ref) => {
          const date = fromIso(engine, ref.isoDateInYear, ref.calendarSystem)
          const months = engine.getMonthsOfYear(date)
          expect(months).toHaveLength(ref.monthsInYear)
          expect(engine.getDateFields(date).monthsInYear).toBe(ref.monthsInYear)
          if (ref.monthCodes !== undefined) {
            expect(months.map((month) => engine.getDateFields(month).monthCode)).toEqual(
              ref.monthCodes,
            )
          }
        },
      )
    })

    describe('calendar arithmetic', () => {
      it('constrains month arithmetic at month ends', () => {
        const jan31 = fromIso(engine, '2024-01-31', 'gregory')
        expect(isoString(engine, engine.add(jan31, { months: 1 }))).toBe('2024-02-29')
        expect(
          isoString(engine, engine.add(fromIso(engine, '2023-01-31', 'gregory'), { months: 1 })),
        ).toBe('2023-02-28')
        expect(() => engine.add(jan31, { months: 1 }, 'reject')).toThrow(DateRangeError)
      })

      it('adds days as calendar days across DST changes', () => {
        const before = fromIso(engine, '2026-03-07', 'gregory')
        const after = engine.add(before, { days: 2 })
        expect(isoString(engine, after)).toBe('2026-03-09')
        expect(engine.until(before, after, 'days')).toBe(2)
      })

      it('compares by absolute date regardless of calendar', () => {
        const a = fromIso(engine, '2024-03-01', 'gregory')
        const b = fromIso(engine, '2024-03-02', 'gregory')
        expect(engine.compare(a, b)).toBe(-1)
        expect(engine.compare(b, a)).toBe(1)
        expect(engine.compare(a, a)).toBe(0)
      })

      it('builds stable keys including the calendar', () => {
        expect(engine.toKey(fromIso(engine, '2024-03-01', 'gregory'))).toBe('gregory:2024-03-01')
        expect(engine.toKey(fromIso(engine, '2024-03-01', 'iso8601'))).toBe('iso8601:2024-03-01')
      })

      it('rejects invalid fields with InvalidCalendarFieldsError', () => {
        expect(() =>
          engine.createDate({ year: 2024, monthCode: 'M13', day: 1 }, 'gregory'),
        ).toThrow(InvalidCalendarFieldsError)
        expect(() => engine.createDate({ year: 2023, month: 2, day: 29 }, 'gregory')).toThrow(
          InvalidCalendarFieldsError,
        )
        expect(
          isoString(
            engine,
            engine.createDate({ year: 2023, month: 2, day: 29 }, 'gregory', 'constrain'),
          ),
        ).toBe('2023-02-28')
      })

      it.runIf(supports('hebrew'))(
        'maps Adar I to Adar in a non-leap year when constrained',
        () => {
          const adarI = engine.createDate({ year: 5784, monthCode: 'M05L', day: 1 }, 'hebrew')
          const nextYear = engine.add(adarI, { years: 1 })
          expect(engine.getDateFields(nextYear).monthCode).toBe('M06')
          expect(engine.getDateFields(nextYear).year).toBe(5785)
          expect(() =>
            engine.createDate({ year: 5785, monthCode: 'M05L', day: 1 }, 'hebrew'),
          ).toThrow(InvalidCalendarFieldsError)
        },
      )

      it.runIf(supports('coptic'))('has a 6-day epagomenal month in a Coptic leap year', () => {
        const leapNasie = engine.createDate({ year: 1739, monthCode: 'M13', day: 1 }, 'coptic')
        const commonNasie = engine.createDate({ year: 1740, monthCode: 'M13', day: 1 }, 'coptic')
        expect(engine.getDateFields(leapNasie).daysInMonth).toBe(6)
        expect(engine.getDateFields(commonNasie).daysInMonth).toBe(5)
      })
    })

    describe('periods and iteration', () => {
      it('uses Sunday = 0 weekday numbering', () => {
        // 2024-03-03 is a Sunday.
        expect(engine.getDateFields(fromIso(engine, '2024-03-03', 'gregory')).dayOfWeek).toBe(0)
        expect(engine.getDateFields(fromIso(engine, '2024-03-09', 'gregory')).dayOfWeek).toBe(6)
      })

      it('computes week periods for any first weekday', () => {
        const wednesday = fromIso(engine, '2024-03-06', 'gregory')
        const mondayWeek = engine.getWeekPeriod(wednesday, 1)
        expect(isoString(engine, mondayWeek.start)).toBe('2024-03-04')
        expect(isoString(engine, mondayWeek.end)).toBe('2024-03-11')
        expect(isoString(engine, engine.startOfWeek(wednesday, 0))).toBe('2024-03-03')
        expect(isoString(engine, engine.startOfWeek(wednesday, 6))).toBe('2024-03-02')
        expect(isoString(engine, engine.startOfWeek(wednesday, 3))).toBe('2024-03-06')
      })

      it.each(options.expectedCalendarSystems)(
        '%s: months of a year tile the year exactly',
        (calendarSystem) => {
          for (const iso of ['1999-06-15', '2024-03-01', '2025-08-01', '2033-11-20']) {
            const date = fromIso(engine, iso, calendarSystem)
            const year = engine.getPeriod(date, 'year')
            const months = engine.getMonthsOfYear(date)
            const fields = engine.getDateFields(date)
            expect(months).toHaveLength(fields.monthsInYear)
            expect(engine.equals(months[0] ?? date, year.start)).toBe(true)
            let days = 0
            const codes = new Set<string>()
            for (const [index, month] of months.entries()) {
              const monthPeriod = engine.getPeriod(month, 'month')
              const next = months[index + 1] ?? year.end
              expect(engine.equals(monthPeriod.end, next)).toBe(true)
              const monthFields = engine.getDateFields(month)
              expect(monthFields.day).toBe(1)
              codes.add(monthFields.monthCode)
              days += monthFields.daysInMonth
            }
            expect(codes.size).toBe(months.length)
            expect(days).toBe(fields.daysInYear)
            expect(engine.until(year.start, year.end, 'days')).toBe(fields.daysInYear)
          }
        },
      )

      it('defines ISO week numbers explicitly', () => {
        // 2021-01-03 (Sunday) belongs to ISO week 53 of 2020.
        expect(engine.getIsoWeek(fromIso(engine, '2021-01-03', 'gregory'))).toEqual({
          week: 53,
          year: 2020,
        })
        const isoFields = engine.getDateFields(fromIso(engine, '2021-01-03', 'iso8601'))
        expect(isoFields.weekOfYear).toBe(53)
        expect(isoFields.yearOfWeek).toBe(2020)
      })

      it.each(options.expectedCalendarSystems.filter((id) => id !== 'iso8601'))(
        '%s: calendar-specific week numbers are not invented',
        (calendarSystem) => {
          const fields = engine.getDateFields(fromIso(engine, '2024-03-01', calendarSystem))
          expect(fields.weekOfYear).toBeUndefined()
          expect(fields.yearOfWeek).toBeUndefined()
        },
      )
    })

    describe('time zones and wall-clock resolution', () => {
      it.each(transitionReferences)('lists transitions in $timeZone', (ref) => {
        const result = engine.getTimeZoneTransitions(
          ref.timeZone,
          instant(ref.from),
          instant(ref.to),
        )
        expect(result.map((value) => new Date(value).toISOString())).toEqual(ref.transitions)
      })

      it('includes a transition exactly at the range start and excludes one at the end', () => {
        const transition = instant('2026-03-08T07:00:00Z')
        expect(
          engine.getTimeZoneTransitions(
            'America/New_York',
            transition,
            addMilliseconds(transition, 1),
          ),
        ).toEqual([transition])
        expect(
          engine.getTimeZoneTransitions(
            'America/New_York',
            addMilliseconds(transition, -hour),
            transition,
          ),
        ).toEqual([])
      })

      it('resolves unique, nonexistent and repeated wall-clock times', () => {
        const springDay = fromIso(engine, '2026-03-08', 'gregory')
        const fallDay = fromIso(engine, '2026-11-01', 'gregory')
        const zone = 'America/New_York'

        expect(
          engine.resolveLocalDateTime(
            engine.createLocalDateTime(springDay, { hour: 1, minute: 30 }),
            zone,
          ),
        ).toEqual({
          kind: 'unique',
          instant: instant('2026-03-08T06:30:00Z'),
        })
        const gap = engine.createLocalDateTime(springDay, { hour: 2, minute: 30 })
        expect(engine.resolveLocalDateTime(gap, zone)).toEqual({
          kind: 'nonexistent',
          earlier: instant('2026-03-08T06:30:00Z'),
          later: instant('2026-03-08T07:30:00Z'),
        })
        const overlap = engine.createLocalDateTime(fallDay, { hour: 1, minute: 30 })
        expect(engine.resolveLocalDateTime(overlap, zone)).toEqual({
          kind: 'repeated',
          earlier: instant('2026-11-01T05:30:00Z'),
          later: instant('2026-11-01T06:30:00Z'),
        })

        expect(engine.toInstant(gap, zone, 'compatible')).toBe(instant('2026-03-08T07:30:00Z'))
        expect(engine.toInstant(overlap, zone, 'compatible')).toBe(instant('2026-11-01T05:30:00Z'))
        expect(engine.toInstant(overlap, zone, 'later')).toBe(instant('2026-11-01T06:30:00Z'))
        expect(() => engine.toInstant(gap, zone, 'reject')).toThrow(NonexistentLocalTimeError)
        expect(() => engine.toInstant(overlap, zone, 'reject')).toThrow(AmbiguousLocalTimeError)
      })

      it('handles a 30-minute DST gap (Australia/Lord_Howe)', () => {
        const day = fromIso(engine, '2026-10-04', 'gregory')
        const gap = engine.createLocalDateTime(day, { hour: 2, minute: 15 })
        expect(engine.resolveLocalDateTime(gap, 'Australia/Lord_Howe').kind).toBe('nonexistent')
        const after = engine.createLocalDateTime(day, { hour: 2, minute: 30 })
        expect(engine.resolveLocalDateTime(after, 'Australia/Lord_Howe')).toEqual({
          kind: 'unique',
          instant: instant('2026-10-03T15:30:00Z'),
        })
      })
    })

    describe('formatting', () => {
      it.each(options.expectedCalendarSystems)(
        '%s: formatted day numbers agree with engine fields',
        (calendarSystem) => {
          if (!engine.isFormattingSupported(calendarSystem)) return
          const formatter = engine.createCalendarDateFormatter({
            locale: 'en-u-nu-latn',
            calendarSystem,
            format: { day: 'numeric' },
          })
          for (const iso of ['2024-01-01', '2024-03-11', '2025-07-25', '2025-09-11']) {
            const date = fromIso(engine, iso, calendarSystem)
            const day = formatter.formatToParts(date).find((part) => part.type === 'day')?.value
            expect(Number(day), `${calendarSystem} ${iso}`).toBe(engine.getDateFields(date).day)
          }
        },
      )

      it.runIf(supports('hebrew'))('formats Hebrew leap months with their own names', () => {
        const formatter = engine.createCalendarDateFormatter({
          locale: 'en',
          calendarSystem: 'hebrew',
          format: { month: 'long' },
        })
        expect(
          formatter.format(engine.createDate({ year: 5784, monthCode: 'M05L', day: 1 }, 'hebrew')),
        ).toBe('Adar I')
        expect(
          formatter.format(engine.createDate({ year: 5784, monthCode: 'M06', day: 1 }, 'hebrew')),
        ).toBe('Adar II')
        expect(
          formatter.format(engine.createDate({ year: 5785, monthCode: 'M06', day: 1 }, 'hebrew')),
        ).toBe('Adar')
      })

      it('formats calendar dates independently of time zones, including skipped days', () => {
        const formatter = engine.createCalendarDateFormatter({
          locale: 'en-US',
          calendarSystem: 'gregory',
          format: { year: 'numeric', month: 'short', day: 'numeric' },
        })
        expect(formatter.format(fromIso(engine, '2011-12-30', 'gregory'))).toBe('Dec 30, 2011')
        expect(formatter.format(fromIso(engine, '0050-01-01', 'gregory'))).toBe('Jan 1, 50')
      })

      it('formats instants in the configured zone and calendar', () => {
        const formatter = engine.createInstantFormatter({
          locale: 'en-US',
          calendarSystem: 'gregory',
          timeZone: 'Asia/Kathmandu',
          format: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
        })
        expect(formatter.format(instant('2026-06-01T00:00:00Z'))).toBe('05:45')
        expect(formatter.resolved.calendarSystem).toBe('gregory')
      })

      it('reuses cached Intl formatters', () => {
        const options = {
          locale: 'en',
          calendarSystem: 'gregory',
          format: { month: 'long' },
        } as const
        const first = engine.createCalendarDateFormatter(options)
        const second = engine.createCalendarDateFormatter({ ...options, format: { month: 'long' } })
        expect(second.resolved).toEqual(first.resolved)
      })
    })
  })
}
