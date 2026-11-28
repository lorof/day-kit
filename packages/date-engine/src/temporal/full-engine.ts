import { Temporal } from 'temporal-polyfill/full/implementation'
import type { DateEngine } from '../contracts/date-engine'
import { createTemporalEngine } from './create-temporal-engine'

/**
 * Date engine with every calendar system supported by temporal-polyfill
 * (`temporal-polyfill/full/implementation`). Never uses or installs a global Temporal.
 */
export function createTemporalDateEngine(): DateEngine {
  return createTemporalEngine({ name: 'temporal-polyfill/full', Temporal })
}
