import {
  createCalendar,
  type AnyCalendarFeature,
  type Calendar,
  type CalendarOptions,
  type CalendarParams,
  type SelectionMode,
} from '@day-kit/core'
import {
  getCurrentScope,
  onScopeDispose,
  shallowRef,
  toRaw,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from 'vue'
import { trackCalls } from './track-calls'

/**
 * Creates a calendar for the current component (or effect scope) and keeps it in sync with `options`.
 *
 * - `options` is a plain object, a ref or a getter. Use a getter (`() => ({ locale: locale.value, … })`)
 *   or a ref for options that change; a plain object is read once.
 * - Every method call on the returned calendar is tracked, so templates and `computed` values that read
 *   models update when the calendar state or the options change.
 * - Option changes are applied before the component re-renders; option-driven transitions (e.g. a
 *   time-zone change) and their callbacks run then too, never during render.
 * - The subscription is removed when the scope is disposed.
 */
export function useCalendar<
  const TFeatures extends readonly AnyCalendarFeature[],
  const TMode extends SelectionMode = 'none',
>(
  options: MaybeRefOrGetter<CalendarOptions<TFeatures, CalendarParams<TMode>>>,
): Calendar<TFeatures, CalendarParams<TMode>> {
  // A reactive() options object is unwrapped, so the calendar compares the consumer's raw arrays and
  // functions by reference.
  const read = () => toRaw(toValue(options))
  const calendar = createCalendar<TFeatures, TMode>(read())

  const version = shallowRef(0)
  const invalidate = (): void => {
    version.value++
  }
  const unsubscribe = calendar.subscribe(invalidate)

  watch(read, (next) => {
    calendar.setOptions(next, { notify: false })
    calendar.commitOptions()
    // Options can change models (locale, time zone) without changing the state snapshot.
    invalidate()
  })

  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      unsubscribe()
      calendar.destroy()
    })
  }

  // Reading the version inside a render or computed makes it depend on this calendar.
  return trackCalls(calendar, () => version.value)
}
