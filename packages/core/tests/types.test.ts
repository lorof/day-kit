import { describe, expectTypeOf, it } from 'vitest'
import {
  createCalendar,
  defineFeature,
  monthViewFeature,
  type CalendarFeature,
  type FeatureTypeLambda,
  type MonthModel,
  type MonthViewModel,
  type StaticFeatureTypes,
} from '../src/index'
import { engine } from './helpers'

// A custom view feature with its own view id and model.
interface AgendaModel {
  readonly view: 'agenda'
  readonly items: readonly string[]
}
const agendaFeature = defineFeature<
  StaticFeatureTypes<{
    options: { agendaLength?: number }
    views: 'agenda'
    viewModel: AgendaModel
  }>
>({
  name: 'agenda',
  views: [
    {
      id: 'agenda',
      getPeriod: (context, anchor) => ({
        start: anchor,
        end: context.engine.add(anchor, { days: 1 }),
      }),
      navigate: (context, request) =>
        context.engine.add(request.anchor, { days: request.direction }),
      getModel: () => ({ view: 'agenda', items: [] }),
    },
  ],
})

// A generic feature factory capturing a consumer type.
interface Appointment {
  readonly id: string
  readonly startsAt: Date
}
type TaggedOutput<T> = {
  options: { items?: readonly T[]; getLabel?: (item: T) => string }
  state: object
  api: { getItems: () => readonly T[] }
  views: never
  viewModel: never
}
interface TaggedTypes<T> extends FeatureTypeLambda {
  readonly output: TaggedOutput<T>
}
function taggedFeature<T>(): CalendarFeature<TaggedTypes<T>> {
  return defineFeature<TaggedTypes<T>>({
    name: 'tagged',
    createApi: (context) => ({ getItems: () => context.getOptions().items ?? [] }),
  })
}

describe('type inference', () => {
  it('infers feature APIs, views and view models', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, agendaFeature],
      fixedWeeks: true,
      agendaLength: 3,
    })
    expectTypeOf(calendar.getMonthModel()).toEqualTypeOf<MonthModel>()
    expectTypeOf(calendar.getView()).toEqualTypeOf<'month' | 'agenda'>()
    expectTypeOf(calendar.getViewModel()).toEqualTypeOf<MonthViewModel | AgendaModel>()
    expectTypeOf(calendar.getState().date).toEqualTypeOf<Date>()
    const model = calendar.getViewModel()
    if (model.view === 'agenda') expectTypeOf(model.items).toEqualTypeOf<readonly string[]>()
  })

  it('types callbacks and controlled state from the installed views', () => {
    createCalendar({
      dateEngine: engine,
      features: [monthViewFeature],
      initialState: { view: 'month', date: new Date() },
      onViewChange: (view) => {
        expectTypeOf(view).toEqualTypeOf<'month'>()
      },
      onStateChange: (state, change) => {
        expectTypeOf(state.view).toEqualTypeOf<'month'>()
        expectTypeOf(change.changed).toEqualTypeOf<
          readonly ('date' | 'view' | 'selection' | 'rangePreview')[]
        >()
      },
    })
  })

  it('captures consumer types through feature factories', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, taggedFeature<Appointment>()],
      items: [],
      getLabel: (item) => {
        expectTypeOf(item).toEqualTypeOf<Appointment>()
        return item.id
      },
    })
    expectTypeOf(calendar.getItems()).toEqualTypeOf<readonly Appointment[]>()
  })

  it('rejects invalid combinations', () => {
    const minimal = createCalendar({ dateEngine: engine, features: [monthViewFeature] })
    expectTypeOf(minimal).not.toHaveProperty('getItems')
    // Checked by the type checker only; the calls are invalid at runtime.
    function invalidUsage(): void {
      // @ts-expect-error unknown option
      createCalendar({ dateEngine: engine, features: [monthViewFeature], fixedWeekz: true })
      // @ts-expect-error options of features that are not installed
      createCalendar({ dateEngine: engine, features: [monthViewFeature], agendaLength: 3 })
      // @ts-expect-error unknown view id
      minimal.setView('agenda')
      // @ts-expect-error dates must be native Dates
      minimal.goToDate('2024-01-01')
      // @ts-expect-error the engine is required
      createCalendar({ features: [monthViewFeature] })
    }
    expectTypeOf(invalidUsage).toBeFunction()
  })
})
