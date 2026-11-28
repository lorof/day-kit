import { CalendarConfigurationError, type CalendarDate } from '@day-kit/date-engine'
import type { CalendarContext, NavigationRequest } from '../types/context-types'

/** Restores the intended day of month after landing in a possibly shorter month. */
function withPreferredDay(
  context: CalendarContext,
  monthDay: CalendarDate,
  preferredDay: number,
): CalendarDate {
  const { daysInMonth } = context.engine.getDateFields(monthDay)
  return context.engine.with(monthDay, { day: Math.min(preferredDay, daysInMonth) })
}

export function stepDays(
  context: CalendarContext,
  request: NavigationRequest,
  days: number,
): CalendarDate {
  return context.engine.add(request.anchor, { days: request.direction * days })
}

export function stepMonths(
  context: CalendarContext,
  request: NavigationRequest,
  months: number,
): CalendarDate {
  const { engine } = context
  const first = engine.add(engine.startOfMonth(request.anchor), {
    months: request.direction * months,
  })
  return withPreferredDay(context, first, request.preferredDay)
}

/** Steps whole calendar years; leap months constrain (e.g. Adar I → Adar in a common year). */
export function stepYears(
  context: CalendarContext,
  request: NavigationRequest,
  years: number,
): CalendarDate {
  const { engine } = context
  const first = engine.add(engine.startOfMonth(request.anchor), {
    years: request.direction * years,
  })
  return withPreferredDay(context, first, request.preferredDay)
}

export function validatePositiveInteger(value: number | undefined, label: string): void {
  if (value !== undefined && (!Number.isInteger(value) || value < 1)) {
    throw new CalendarConfigurationError(`${label} must be a positive integer.`)
  }
}
