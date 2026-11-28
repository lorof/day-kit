import type { CalendarStateSource } from './calendar-state-source'

/**
 * Returns a snapshot getter for a selected value that stays referentially stable while the
 * selection is equal, as required by `useSyncExternalStore`.
 */
export function createSelectedSnapshot<TState, TSelected>(
  source: CalendarStateSource<TState>,
  selector: (state: TState) => TSelected,
  isEqual: (a: TSelected, b: TSelected) => boolean,
): () => TSelected {
  let cached: { readonly state: TState; readonly selected: TSelected } | undefined
  return () => {
    const state = source.getState()
    if (cached !== undefined && cached.state === state) return cached.selected
    const selected = selector(state)
    if (cached !== undefined && isEqual(cached.selected, selected)) {
      cached = { state, selected: cached.selected }
      return cached.selected
    }
    cached = { state, selected }
    return selected
  }
}
