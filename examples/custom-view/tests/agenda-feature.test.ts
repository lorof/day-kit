import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { agendaFeature, type AgendaModel } from '../src/agenda-feature'

describe('custom view example', () => {
  it('adds a typed, navigable agenda view', () => {
    const calendar = createCalendar({
      dateEngine: createGregorianDateEngine(),
      features: [monthViewFeature, agendaFeature],
      timeZone: 'UTC',
      agendaDays: 3,
      initialState: { date: new Date('2024-03-30T00:00:00Z'), view: 'agenda' },
    })
    expectTypeOf(calendar.getView()).toEqualTypeOf<'month' | 'agenda'>()

    const model = calendar.getViewModel()
    if (model.view !== 'agenda') throw new Error('expected the agenda view')
    expectTypeOf(model).toEqualTypeOf<AgendaModel>()
    expect(model.days.map((day) => day.label)).toEqual(['30 Saturday', '31 Sunday', '1 Monday'])

    calendar.next()
    expect(calendar.getDate()).toEqual(new Date('2024-04-02T00:00:00Z'))
    calendar.setView('month')
    expect(calendar.getMonthModel().label).toBe('April 2024')
  })
})
