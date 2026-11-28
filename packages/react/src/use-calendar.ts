import {
  createCalendar,
  type AnyCalendarFeature,
  type Calendar,
  type CalendarOptions,
  type CalendarParams,
  type SelectionMode,
} from '@day-kit/core'
import { useState, useSyncExternalStore } from 'react'
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect'

/**
 * Creates a calendar for the component's lifetime and keeps it in sync with `options`.
 *
 * - The instance identity is stable; `features` and the engine kind must not change.
 * - Options are applied during render without notifications, so models read in the same render see
 *   them. Option-driven transitions (e.g. a time-zone change) and callbacks run in a layout effect,
 *   never during render (design decision: React adapter).
 * - The component re-renders when the calendar state changes (`useSyncExternalStore`).
 */
export function useCalendar<
  const TFeatures extends readonly AnyCalendarFeature[],
  const TMode extends SelectionMode = 'none',
>(
  options: CalendarOptions<TFeatures, CalendarParams<TMode>>,
): Calendar<TFeatures, CalendarParams<TMode>> {
  const [calendar] = useState(() => createCalendar<TFeatures, TMode>(options))

  // Idempotent and notification-free: safe in render, including discarded concurrent renders.
  calendar.setOptions(options, { notify: false })

  useIsomorphicLayoutEffect(() => {
    // Re-apply the committed options in case a discarded render ran last, then run transitions.
    calendar.setOptions(options, { notify: false })
    calendar.commitOptions()
  }, [calendar, options])

  useSyncExternalStore(calendar.subscribe, calendar.getState, calendar.getState)
  return calendar
}
