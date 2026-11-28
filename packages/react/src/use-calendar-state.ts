import { useMemo, useSyncExternalStore } from 'react'
import type { CalendarStateSource } from './calendar-state-source'
import { createSelectedSnapshot } from './selected-snapshot'

/**
 * Subscribes to a slice of calendar state. The component re-renders only when the selected value
 * changes according to `isEqual` (default `Object.is`). Pass a stable `selector` for best results.
 */
export function useCalendarState<TState, TSelected>(
  calendar: CalendarStateSource<TState>,
  selector: (state: TState) => TSelected,
  isEqual: (a: TSelected, b: TSelected) => boolean = Object.is,
): TSelected {
  const getSelected = useMemo(
    () => createSelectedSnapshot(calendar, selector, isEqual),
    [calendar, selector, isEqual],
  )
  return useSyncExternalStore(calendar.subscribe, getSelected, getSelected)
}
