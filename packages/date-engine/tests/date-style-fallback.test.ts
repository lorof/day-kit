import { describe, expect, it } from 'vitest'
import { hasUnexpectedTimeParts, withoutDateStyle } from '../src/formatting/date-style-fallback'

describe('dateStyle fallback', () => {
  it('detects time parts in a date-only format (Chromium he + hebrew + dateStyle)', () => {
    // formatToParts of the broken Chromium output "57870617 12:00 PM".
    const broken: Intl.DateTimeFormatPart[] = [
      { type: 'year', value: '5787' },
      { type: 'month', value: '06' },
      { type: 'day', value: '17' },
      { type: 'literal', value: ' ' },
      { type: 'hour', value: '12' },
      { type: 'literal', value: ':' },
      { type: 'minute', value: '00' },
      { type: 'literal', value: ' ' },
      { type: 'dayPeriod', value: 'PM' },
    ]
    expect(hasUnexpectedTimeParts(broken)).toBe(true)
    expect(hasUnexpectedTimeParts([{ type: 'day', value: '17' }])).toBe(false)
  })

  it('maps date styles to equivalent components and keeps other options', () => {
    expect(withoutDateStyle({ dateStyle: 'full' })).toEqual({
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    expect(withoutDateStyle({ dateStyle: 'medium', numberingSystem: 'arab' })).toEqual({
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      numberingSystem: 'arab',
    })
    expect(withoutDateStyle({ month: 'long' })).toEqual({ month: 'long' })
  })
})
