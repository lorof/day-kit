import { useState, type RefObject } from 'react'
import { observeRowLanes, type RowLaneLimitOptions } from './row-lane-observer'
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect'

/**
 * How many event lanes fit a calendar row (a month week, an all-day strip), measured from what is
 * rendered: put `data-lane={placement.lane}` on event bars and `data-lane-more` on "+N more", and
 * pass the result to `getRowEventLayout({ days, maxLanes })`. The row's height must come from its
 * container (e.g. `minmax(0, 1fr)`), not from its content.
 *
 * `undefined` means "no limit yet": on the server, and in the browser until a bar was measured.
 */
export function useRowLaneLimit(
  row: RefObject<HTMLElement | null>,
  options: RowLaneLimitOptions = {},
): number | undefined {
  const [lanes, setLanes] = useState<number | undefined>(undefined)
  const { laneSelector, moreSelector, min } = options
  // Layout effect: measured after the DOM is updated and before the browser paints.
  useIsomorphicLayoutEffect(() => {
    const element = row.current
    if (element === null) return undefined
    return observeRowLanes(element, { laneSelector, moreSelector, min }, setLanes)
  }, [row, laneSelector, moreSelector, min])
  return lanes
}
