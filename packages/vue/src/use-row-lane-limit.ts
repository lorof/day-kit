import { shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { observeRowLanes, type RowLaneLimitOptions } from './row-lane-observer'

/**
 * How many event lanes fit a calendar row (a month week, an all-day strip), measured from what is
 * rendered: put `data-lane="<lane>"` on event bars and `data-lane-more` on "+N more", and pass the
 * result to `getRowEventLayout({ days, maxLanes })`. The row's height must come from its container
 * (e.g. `minmax(0, 1fr)`), not from its content.
 *
 * `undefined` means "no limit yet": on the server, and in the browser until a bar was measured.
 */
export function useRowLaneLimit(
  row: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: RowLaneLimitOptions = {},
): Readonly<Ref<number | undefined>> {
  const lanes = shallowRef<number | undefined>(undefined)
  // Stops with the component's scope, like any watcher created in setup.
  watch(
    () => toValue(row),
    (element, _previous, onCleanup) => {
      if (element === null || element === undefined) return
      onCleanup(
        observeRowLanes(element, options, (next) => {
          lanes.value = next
        }),
      )
    },
    // After the DOM is patched, before the browser paints.
    { immediate: true, flush: 'post' },
  )
  return lanes
}
