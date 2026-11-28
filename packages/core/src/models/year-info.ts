import type { CalendarDate } from '@day-kit/date-engine'
import type { CalendarContext } from '../types/context-types'
import type { EraSpan, YearInfo } from '../types/model-types'

/**
 * Eras within a year, found by scanning month starts and then the days of the month where the era
 * changes (e.g. Japanese Heisei → Reiwa on 2019-05-01). No era boundaries are hardcoded.
 */
export function getYearEras(context: CalendarContext, yearStart: CalendarDate): readonly EraSpan[] {
  const { engine } = context
  const first = engine.getDateFields(yearStart)
  if (first.era === undefined || first.eraYear === undefined) return []
  const spans: EraSpan[] = [
    { era: first.era, eraYear: first.eraYear, start: context.getDayDate(yearStart).date },
  ]
  const months = engine.getMonthsOfYear(yearStart)
  const yearEnd = engine.add(yearStart, { years: 1 })
  let currentEra = first.era
  for (const [index, monthStart] of months.entries()) {
    const nextMonth = months[index + 1] ?? yearEnd
    const lastDay = engine.add(nextMonth, { days: -1 })
    if (engine.getDateFields(lastDay).era === currentEra) continue
    for (
      let day = monthStart;
      engine.compare(day, nextMonth) < 0;
      day = engine.add(day, { days: 1 })
    ) {
      const fields = engine.getDateFields(day)
      if (fields.era !== undefined && fields.eraYear !== undefined && fields.era !== currentEra) {
        spans.push({
          era: fields.era,
          eraYear: fields.eraYear,
          start: context.getDayDate(day).date,
        })
        currentEra = fields.era
      }
    }
  }
  return spans
}

export function buildYearInfo(context: CalendarContext, anchor: CalendarDate): YearInfo {
  const { engine } = context
  const period = engine.getPeriod(anchor, 'year')
  const fields = engine.getDateFields(period.start)
  return {
    id: `year:${engine.toKey(period.start)}`,
    start: context.getDayDate(period.start).date,
    end: context.getDayDate(period.end).date,
    year: fields.year,
    ...(fields.era === undefined ? {} : { era: fields.era }),
    ...(fields.eraYear === undefined ? {} : { eraYear: fields.eraYear }),
    eras: getYearEras(context, period.start),
    label: context.formatDate(period.start, { year: 'numeric' }),
    monthsInYear: fields.monthsInYear,
    daysInYear: fields.daysInYear,
    inLeapYear: fields.inLeapYear,
  }
}
