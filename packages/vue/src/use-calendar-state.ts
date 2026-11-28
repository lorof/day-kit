import { getCurrentScope, onScopeDispose, shallowReadonly, shallowRef, type Ref } from 'vue'
import type { CalendarStateSource } from './calendar-state-source'

/**
 * A ref with a slice of calendar state. It changes only when the selected value changes according to
 * `isEqual` (default `Object.is`), so dependents do not update for unrelated state changes.
 */
export function useCalendarState<TState, TSelected>(
  calendar: CalendarStateSource<TState>,
  selector: (state: TState) => TSelected,
  isEqual: (a: TSelected, b: TSelected) => boolean = Object.is,
): Readonly<Ref<TSelected>> {
  let current = selector(calendar.getState())
  const selected = shallowRef(current)
  const unsubscribe = calendar.subscribe(() => {
    const next = selector(calendar.getState())
    if (isEqual(current, next)) return
    current = next
    selected.value = next
  })
  if (getCurrentScope() !== undefined) onScopeDispose(unsubscribe)
  return shallowReadonly(selected)
}
