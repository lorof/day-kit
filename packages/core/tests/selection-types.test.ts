import { describe, expectTypeOf, it } from 'vitest'
import {
  createCalendar,
  monthViewFeature,
  type RangeSelection,
  type SelectionMode,
} from '../src/index'
import { engine } from './helpers'

const features = [monthViewFeature] as const

function pickMode(): SelectionMode {
  return 'range'
}

describe('selection types', () => {
  it('defaults to no selection', () => {
    const calendar = createCalendar({ dateEngine: engine, features })
    expectTypeOf(calendar.getSelection()).toEqualTypeOf<null>()
  })

  it('infers values and callbacks from the mode', () => {
    const single = createCalendar({
      dateEngine: engine,
      features,
      selectionMode: 'single',
      onSelectionChange: (value) => {
        expectTypeOf(value).toEqualTypeOf<Date | null>()
      },
    })
    expectTypeOf(single.getState().selection).toEqualTypeOf<Date | null>()

    const multiple = createCalendar({ dateEngine: engine, features, selectionMode: 'multiple' })
    expectTypeOf(multiple.getSelection()).toEqualTypeOf<readonly Date[]>()
    expectTypeOf(multiple.setSelection).parameter(0).toEqualTypeOf<readonly Date[]>()

    const range = createCalendar({
      dateEngine: engine,
      features,
      selectionMode: 'range',
      initialState: { selection: { start: new Date(), end: null } },
      onStateChange: (state) => {
        expectTypeOf(state.selection).toEqualTypeOf<RangeSelection>()
      },
    })
    expectTypeOf(range.getSelection()).toEqualTypeOf<RangeSelection>()
  })

  it('widens to a union for runtime-selected modes', () => {
    const mode = pickMode()
    const calendar = createCalendar({ dateEngine: engine, features, selectionMode: mode })
    expectTypeOf(calendar.getSelection()).toEqualTypeOf<Date | readonly Date[] | RangeSelection>()
  })

  it('rejects values of the wrong mode', () => {
    function invalidUsage(): void {
      createCalendar({
        dateEngine: engine,
        features,
        selectionMode: 'single',
        // @ts-expect-error a single-mode callback receives Date | null
        onSelectionChange: (value: readonly Date[]) => value,
      })
      createCalendar({
        dateEngine: engine,
        features,
        selectionMode: 'range',
        // @ts-expect-error range state must be { start, end } | null
        initialState: { selection: [new Date()] },
      })
      // @ts-expect-error unknown selection mode
      createCalendar({ dateEngine: engine, features, selectionMode: 'singel' })
      createCalendar({ dateEngine: engine, features, selectionMode: 'multiple' })
        // @ts-expect-error multiple mode takes an array
        .setSelection(new Date())
    }
    expectTypeOf(invalidUsage).toBeFunction()
  })
})
