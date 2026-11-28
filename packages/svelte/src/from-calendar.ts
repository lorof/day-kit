import { untrack } from 'svelte'
import { createSubscriber } from 'svelte/reactivity'
import type { CalendarStateSource } from './calendar-state-source'

/**
 * A slice of calendar state as `{ current }`. Reading `current` in a template or effect makes it
 * depend on that slice only: it re-runs when the selected value changes according to `isEqual`
 * (default `Object.is`), not for unrelated state changes.
 */
export function fromCalendar<TState, TSelected>(
  calendar: CalendarStateSource<TState>,
  selector: (state: TState) => TSelected,
  isEqual: (a: TSelected, b: TSelected) => boolean = Object.is,
): { readonly current: TSelected } {
  // untrack: read the state without depending on the whole calendar.
  const select = () => selector(untrack(() => calendar.getState()))
  let selected = select()

  const subscribe = createSubscriber((update) =>
    calendar.subscribe(() => {
      const next = select()
      if (isEqual(selected, next)) return
      selected = next
      update()
    }),
  )

  return {
    get current() {
      subscribe()
      // Outside an effect there is no subscription, so read the latest value directly.
      const next = select()
      if (!isEqual(selected, next)) selected = next
      return selected
    },
  }
}
