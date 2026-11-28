import { monthViewFeature, weekViewFeature, type Clock, type DateEngine } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

export const dateEngine: DateEngine = createGregorianDateEngine()
export const features: readonly [typeof monthViewFeature, typeof weekViewFeature] = [
  monthViewFeature,
  weekViewFeature,
]
export const clock: Clock = { now: () => new Date('2024-03-15T12:00:00Z') }
export const march: Date = new Date('2024-03-15T00:00:00Z')
