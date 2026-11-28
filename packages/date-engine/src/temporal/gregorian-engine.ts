import { Temporal } from 'temporal-polyfill/implementation'
import type { DateEngine } from '../contracts/date-engine'
import { createTemporalEngine } from './create-temporal-engine'

/**
 * Smaller date engine that supports only the `iso8601` and `gregory` calendar systems
 * (`temporal-polyfill/implementation`). Other calendars throw `CalendarSystemNotSupportedError`.
 */
export function createGregorianDateEngine(): DateEngine {
  return createTemporalEngine({ name: 'temporal-polyfill/gregorian', Temporal })
}
