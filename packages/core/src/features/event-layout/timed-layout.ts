import type { LayoutItem, TimedLayoutAlgorithm, TimedPlacement } from './layout-types'

/** Zero-duration items occupy one millisecond so that they still collide with overlapping items. */
function effectiveEnd(item: LayoutItem): number {
  return item.end > item.start ? item.end : item.start + 1
}

function overlaps(a: LayoutItem, b: LayoutItem): boolean {
  return a.start < effectiveEnd(b) && b.start < effectiveEnd(a)
}

/**
 * Default timed layout (design decision: event pipeline and layout): items form collision groups by transitive overlap; each item
 * takes the first column whose last item ended before it starts (adjacent items share columns);
 * spans extend right while the next columns are free during the item.
 */
export const defaultTimedLayout: TimedLayoutAlgorithm = (items) => {
  const placements = new Map<string, TimedPlacement>()
  let group: LayoutItem[][] = []
  let groupEnd = Number.NEGATIVE_INFINITY

  const flush = () => {
    group.forEach((columnItems, column) => {
      for (const item of columnItems) {
        let columnSpan = 1
        for (let next = column + 1; next < group.length; next++) {
          if ((group[next] ?? []).some((other) => overlaps(item, other))) break
          columnSpan++
        }
        placements.set(item.id, { column, columnCount: group.length, columnSpan })
      }
    })
    group = []
  }

  for (const item of items) {
    if (item.start >= groupEnd) {
      flush()
      groupEnd = Number.NEGATIVE_INFINITY
    }
    const free = group.findIndex((columnItems) => {
      const last = columnItems[columnItems.length - 1]
      return last === undefined || effectiveEnd(last) <= item.start
    })
    if (free === -1) group.push([item])
    else group[free]?.push(item)
    groupEnd = Math.max(groupEnd, effectiveEnd(item))
  }
  flush()
  return placements
}
