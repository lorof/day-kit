import { createSubscriber } from 'svelte/reactivity'
import { observeRowLanes, type RowLaneLimitOptions } from './row-lane-observer'

export interface RowLaneLimit {
  /**
   * Lanes that fit the observed row. `undefined` means "no limit yet": on the server, and in the
   * browser until a bar was measured.
   */
  readonly current: number | undefined
  /** The action for the row element: `<div use:lanes.observe>`. */
  readonly observe: (row: HTMLElement) => { destroy: () => void }
}

/**
 * How many event lanes fit a calendar row (a month week, an all-day strip), measured from what is
 * rendered: put `data-lane={placement.lane}` on event bars and `data-lane-more` on "+N more", and
 * pass `lanes.current` to `getRowEventLayout({ days, maxLanes })`. The row's height must come from
 * its container (e.g. `minmax(0, 1fr)`), not from its content. One instance per row.
 */
export function createRowLaneLimit(options: RowLaneLimitOptions = {}): RowLaneLimit {
  let lanes: number | undefined
  let notify: (() => void) | undefined
  const subscribe = createSubscriber((update) => {
    notify = update
    return () => {
      notify = undefined
    }
  })
  return {
    get current() {
      subscribe()
      return lanes
    },
    observe(row) {
      const disconnect = observeRowLanes(row, options, (next) => {
        lanes = next
        notify?.()
      })
      return {
        destroy() {
          disconnect()
          lanes = undefined
          notify?.()
        },
      }
    },
  }
}
