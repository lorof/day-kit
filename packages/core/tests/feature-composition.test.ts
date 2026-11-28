import { describe, expect, it } from 'vitest'
import {
  CalendarConfigurationError,
  createCalendar,
  defineFeature,
  monthViewFeature,
  type StaticFeatureTypes,
} from '../src/index'
import { engine } from './helpers'

const counterFeature = defineFeature<StaticFeatureTypes<{ api: { getAnchorLabel: () => string } }>>(
  {
    name: 'anchor-label',
    dependencies: [monthViewFeature],
    createApi: (context) => ({
      getAnchorLabel: () => context.formatDate(context.getAnchor(), { dateStyle: 'medium' }),
    }),
  },
)

describe('feature composition', () => {
  it('adds feature APIs to the instance', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, counterFeature],
      initialState: { date: new Date('2024-03-15T00:00:00Z') },
    })
    expect(calendar.getAnchorLabel()).toBe('Mar 15, 2024')
    expect(calendar.getFeatureNames()).toEqual(['month-view', 'anchor-label'])
  })

  it('validates dependencies, duplicates and API conflicts', () => {
    expect(() => createCalendar({ dateEngine: engine, features: [counterFeature] })).toThrow(
      'Feature "anchor-label" requires feature "month-view"',
    )
    expect(() =>
      createCalendar({ dateEngine: engine, features: [monthViewFeature, monthViewFeature] }),
    ).toThrow(CalendarConfigurationError)
    const conflicting = defineFeature<StaticFeatureTypes<{ api: { next: () => void } }>>({
      name: 'conflict',
      createApi: () => ({ next: () => undefined }),
    })
    expect(() =>
      createCalendar({ dateEngine: engine, features: [monthViewFeature, conflicting] }),
    ).toThrow('defines "next"')
  })

  it('requires a view feature', () => {
    expect(() => createCalendar({ dateEngine: engine, features: [] })).toThrow(
      'at least one view feature',
    )
  })

  it('rejects unsupported calendars and invalid options with descriptive errors', () => {
    expect(() =>
      createCalendar({ dateEngine: engine, features: [monthViewFeature], timeZone: 'Mars/Base' }),
    ).toThrow('"Mars/Base" is not a supported IANA time zone.')
    expect(() =>
      createCalendar({ dateEngine: engine, features: [monthViewFeature], fixedWeeks: 0 }),
    ).toThrow('fixedWeeks must be a boolean or a positive integer.')
  })

  it('does not allow features to change after creation', () => {
    const calendar = createCalendar({ dateEngine: engine, features: [monthViewFeature] })
    expect(() => {
      calendar.setOptions((previous) => ({
        ...previous,
        features: [monthViewFeature, counterFeature] as never,
      }))
    }).toThrow('`features` cannot change')
    expect(() => {
      calendar.setOptions((previous) => ({ ...previous, features: [monthViewFeature] }))
    }).not.toThrow()
  })
})
