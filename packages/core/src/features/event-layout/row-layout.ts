import type { RowLayoutAlgorithm } from './layout-types'

/**
 * Default row layout: items (sorted) take the lowest lane whose last item ends before their first
 * column. Deterministic for a given order.
 */
export const defaultRowLayout: RowLayoutAlgorithm = (items) => {
  const laneEnds: number[] = []
  const lanes = new Map<string, number>()
  for (const item of items) {
    let lane = laneEnds.findIndex((end) => end < item.startColumn)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(item.endColumn)
    } else {
      laneEnds[lane] = item.endColumn
    }
    lanes.set(item.id, lane)
  }
  return lanes
}
