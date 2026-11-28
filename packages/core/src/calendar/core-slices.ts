import {
  CalendarConfigurationError,
  dateFromInstant,
  instantFromDate,
  type CalendarDate,
} from '@day-kit/date-engine'
import type { Clock } from '../types/clock'
import type { StateSliceDefinition } from '../types/context-types'
import type { StateChange } from '../types/state-types'

interface DateSliceOptions {
  readonly clock?: Clock | undefined
  onDateChange?(date: Date, change: StateChange): void
}

interface ViewSliceOptions {
  onViewChange?(view: string, change: StateChange): void
}

export const systemClock: Clock = { now: () => new Date() }

/**
 * The active date anchor. Internally an ISO-calendar civil day, so calendar changes keep the day
 * and time-zone changes keep civil-day identity (design decision: switching calendar and time zone). Publicly the start of that day.
 */
export const dateSlice: StateSliceDefinition<Date, CalendarDate, DateSliceOptions> = {
  key: 'date',
  getInitial(context, options) {
    const now = instantFromDate((options.clock ?? systemClock).now(), 'clock.now()')
    return context.settings.engine.toCalendarDate(now, context.settings.timeZone, 'iso8601')
  },
  decode(value, context) {
    const instant = instantFromDate(value, 'state.date')
    return context.settings.engine.toCalendarDate(instant, context.settings.timeZone, 'iso8601')
  },
  encode(value, context) {
    return dateFromInstant(
      context.settings.engine.getDayStart(value, context.settings.timeZone).instant,
    )
  },
  equals: (a, b, context) => a === b || context.settings.engine.equals(a, b),
  notify(value, change, options) {
    options.onDateChange?.(value, change)
  },
}

export function createViewSlice(
  viewIds: readonly string[],
): StateSliceDefinition<string, string, ViewSliceOptions> {
  const known = new Set(viewIds)
  return {
    key: 'view',
    getInitial() {
      const first = viewIds[0]
      if (first === undefined) {
        throw new CalendarConfigurationError(
          'A calendar needs at least one view feature (for example monthViewFeature).',
        )
      }
      return first
    },
    decode(value) {
      if (!known.has(value)) {
        throw new CalendarConfigurationError(
          `Unknown view "${value}". Installed views: ${viewIds.join(', ')}.`,
        )
      }
      return value
    },
    encode: (value) => value,
    equals: (a, b) => a === b,
    notify(value, change, options) {
      options.onViewChange?.(value, change)
    },
  }
}
