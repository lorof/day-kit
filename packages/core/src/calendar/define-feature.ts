import type { CalendarFeature, FeatureTypeLambda } from '../types/feature-types'

/**
 * Defines a calendar feature. The type lambda describes the options, state, API, views and
 * view models it adds; the definition is checked against it.
 */
export function defineFeature<TTypes extends FeatureTypeLambda>(
  definition: CalendarFeature<TTypes>,
): CalendarFeature<TTypes> {
  return definition
}
