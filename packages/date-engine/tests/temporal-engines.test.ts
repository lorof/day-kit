import { describe, expect, it } from 'vitest'
import { knownCalendarSystems } from '../src/index'
import {
  createTemporalEngine,
  type TemporalNamespace,
} from '../src/temporal/create-temporal-engine'
import { createTemporalDateEngine } from '../src/temporal/full-engine'
import { createGregorianDateEngine } from '../src/temporal/gregorian-engine'
import { describeDateEngineConformance } from './conformance/date-engine-conformance'

describeDateEngineConformance({
  name: 'temporal-polyfill/full',
  createEngine: createTemporalDateEngine,
  expectedCalendarSystems: knownCalendarSystems,
})

describeDateEngineConformance({
  name: 'temporal-polyfill/gregorian',
  createEngine: createGregorianDateEngine,
  expectedCalendarSystems: ['iso8601', 'gregory'],
})

/**
 * Migration preparation: the same factory against the runtime's native
 * Temporal, when available. This is not a shipped engine.
 */
const nativeTemporal: unknown = Reflect.get(globalThis, 'Temporal')

function isTemporalNamespace(value: unknown): value is TemporalNamespace {
  return (
    typeof value === 'object' && value !== null && 'PlainDate' in value && 'ZonedDateTime' in value
  )
}

if (isTemporalNamespace(nativeTemporal)) {
  describeDateEngineConformance({
    name: 'native Temporal (migration check)',
    createEngine: () => createTemporalEngine({ name: 'native', Temporal: nativeTemporal }),
    expectedCalendarSystems: knownCalendarSystems,
  })
}

describe('engine isolation', () => {
  it('does not install or read a global Temporal', () => {
    const before: unknown = Reflect.get(globalThis, 'Temporal')
    createTemporalDateEngine().getSupportedCalendarSystems()
    createGregorianDateEngine().getSupportedCalendarSystems()
    expect(Reflect.get(globalThis, 'Temporal')).toBe(before)
  })
})
