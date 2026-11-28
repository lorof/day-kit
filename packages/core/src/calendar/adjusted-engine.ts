import type { CalendarDate, CalendarSystem, DateEngine } from '@day-kit/date-engine'

/**
 * Applies `dayAdjustment` of calendar systems (primary or secondary) at the engine boundary.
 *
 * A civil day D of a calendar adjusted by `a` days is represented by the calendar date of D + a: its
 * fields, labels, months and periods are those of the adjusted calendar. Every conversion back to the
 * civil day (day start, ISO date, key, weekday, wall-clock time) removes the shift again, so grids,
 * navigation, today, bounds, selection and events stay on the right civil days without core knowing
 * about adjustments. Unadjusted calendars pass straight through.
 */
export function createAdjustedEngine(
  base: DateEngine,
  getAdjustments: () => ReadonlyMap<CalendarSystem, number>,
): DateEngine {
  const adjustmentOf = (calendarSystem: CalendarSystem): number =>
    getAdjustments().get(calendarSystem) ?? 0
  const shift = (date: CalendarDate, days: number): CalendarDate =>
    days === 0 ? date : base.add(date, { days })
  /** Adjusted calendar date → the handle of its civil day. */
  const toCivil = (date: CalendarDate): CalendarDate =>
    shift(date, -adjustmentOf(base.getCalendarSystem(date)))
  /** Civil-day handle → the adjusted calendar date shown for it. */
  const toShown = (date: CalendarDate): CalendarDate =>
    shift(date, adjustmentOf(base.getCalendarSystem(date)))

  return {
    ...base,
    toCalendarDate: (instant, timeZone, calendarSystem) =>
      toShown(base.toCalendarDate(instant, timeZone, calendarSystem)),
    getDayStart: (date, timeZone) => base.getDayStart(toCivil(date), timeZone),
    toZonedFields(instant, timeZone, calendarSystem) {
      const fields = base.toZonedFields(instant, timeZone, calendarSystem)
      return { ...fields, date: toShown(fields.date) }
    },
    fromIsoDate: (iso, calendarSystem) => toShown(base.fromIsoDate(iso, calendarSystem)),
    toIsoDate: (date) => base.toIsoDate(toCivil(date)),
    withCalendar: (date, calendarSystem) =>
      toShown(base.withCalendar(toCivil(date), calendarSystem)),
    // Keys identify civil days, whatever the adjustment.
    toKey: (date) => base.toKey(toCivil(date)),
    getDateFields(date) {
      const fields = base.getDateFields(date)
      if (adjustmentOf(fields.calendarSystem) === 0) return fields
      // The weekday belongs to the civil day, not to the shifted calendar date.
      return { ...fields, dayOfWeek: base.getDateFields(toCivil(date)).dayOfWeek }
    },
    getIsoWeek: (date) => base.getIsoWeek(toCivil(date)),
    startOfWeek: (date, weekStartsOn) => toShown(base.startOfWeek(toCivil(date), weekStartsOn)),
    getWeekPeriod(date, weekStartsOn) {
      const period = base.getWeekPeriod(toCivil(date), weekStartsOn)
      return { ...period, start: toShown(period.start), end: toShown(period.end) }
    },
    createLocalDateTime: (date, time) => base.createLocalDateTime(toCivil(date), time),
    createCalendarDateFormatter(options) {
      const formatter = base.createCalendarDateFormatter(options)
      // The calendar fields come from the adjusted date, the weekday from the civil day.
      const formatToParts = (date: CalendarDate): Intl.DateTimeFormatPart[] => {
        const parts = formatter.formatToParts(date)
        if (adjustmentOf(base.getCalendarSystem(date)) === 0) return parts
        const civilWeekday = formatter
          .formatToParts(toCivil(date))
          .find((part) => part.type === 'weekday')
        if (civilWeekday === undefined) return parts
        return parts.map((part) => (part.type === 'weekday' ? civilWeekday : part))
      }
      return {
        ...formatter,
        formatToParts,
        format: (date) =>
          adjustmentOf(base.getCalendarSystem(date)) === 0
            ? formatter.format(date)
            : formatToParts(date)
                .map((part) => part.value)
                .join(''),
      }
    },
  }
}
