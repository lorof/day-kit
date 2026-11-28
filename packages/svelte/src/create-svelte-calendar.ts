import {
  createCalendar,
  type AnyCalendarFeature,
  type Calendar,
  type CalendarOptions,
  type CalendarParams,
  type SelectionMode,
} from '@day-kit/core'
import { createSubscriber } from 'svelte/reactivity'
import { trackCalls } from './track-calls'

function sameOptions(a: object, b: object): boolean {
  const aKeys = Object.keys(a)
  if (aKeys.length !== Object.keys(b).length) return false
  return aKeys.every((key) =>
    Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  )
}

/**
 * Creates a calendar for a Svelte 5 component and keeps it in sync with `options`.
 *
 * - `options` is a plain object or a getter (`() => ({ locale, timeZone, … })`). Use a getter for
 *   options that come from props or state: it is read whenever the calendar is used, so Svelte tracks
 *   it like any other dependency.
 * - Every method call on the returned calendar is reactive: templates and `$derived` values that read
 *   models update when the calendar state or the options change. The subscription ends when no effect
 *   reads the calendar any more.
 * - Option-driven transitions (e.g. a time-zone change) and their callbacks run in a microtask after
 *   the options change, never during rendering.
 */
export function createSvelteCalendar<
  const TFeatures extends readonly AnyCalendarFeature[],
  const TMode extends SelectionMode = 'none',
>(
  options:
    | CalendarOptions<TFeatures, CalendarParams<TMode>>
    | (() => CalendarOptions<TFeatures, CalendarParams<TMode>>),
): Calendar<TFeatures, CalendarParams<TMode>> {
  const read = typeof options === 'function' ? options : () => options
  let current = read()
  const calendar = createCalendar<TFeatures, TMode>(current)
  let commitQueued = false

  // Reading options inside a template or effect makes it depend on them; a changed set is applied
  // without notifications, and the transitions it implies run right after.
  function syncOptions(): void {
    const next = read()
    if (next === current || sameOptions(next, current)) return
    current = next
    calendar.setOptions(next, { notify: false })
    if (commitQueued) return
    commitQueued = true
    queueMicrotask(() => {
      commitQueued = false
      calendar.commitOptions()
    })
  }

  // Re-runs every effect that read the calendar when its state changes.
  const subscribe = createSubscriber((update) => calendar.subscribe(update))

  return trackCalls(calendar, () => {
    syncOptions()
    subscribe()
  })
}
