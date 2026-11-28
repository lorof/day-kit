import type { CalendarDate } from '@day-kit/date-engine'
import type { SelectionFlags } from '../types/context-types'
import type { CalendarSettings } from '../types/settings-types'
import { currentSelection, toAnchor, type InternalSelection } from './selection-model'

const unselected: SelectionFlags = {
  isSelected: false,
  isRangeStart: false,
  isRangeEnd: false,
  isInRange: false,
  isRangePreview: false,
}

function orderedPair(
  engine: CalendarSettings['engine'],
  a: CalendarDate,
  b: CalendarDate,
): readonly [CalendarDate, CalendarDate] {
  return engine.compare(a, b) <= 0 ? [a, b] : [b, a]
}

/**
 * Precomputes selection lookups for one decoration pass, so each cell is classified with a few
 * comparisons. Anchors are normalized to the active calendar (month/year reinterpretation).
 */
export function createSelectionFlagsLookup(
  settings: CalendarSettings,
  selection: InternalSelection,
  preview: CalendarDate | null,
): (day: CalendarDate) => SelectionFlags {
  const { engine } = settings
  const current = currentSelection(selection, settings)
  const keyOf = (day: CalendarDate) => engine.toKey(toAnchor(settings, day))

  if (current.mode === 'none') return () => unselected
  if (current.mode === 'single') {
    const key = current.value === null ? undefined : keyOf(current.value)
    return (day) =>
      key !== undefined && keyOf(day) === key ? { ...unselected, isSelected: true } : unselected
  }
  if (current.mode === 'multiple') {
    const keys = new Set(current.values.map(keyOf))
    return (day) => (keys.has(keyOf(day)) ? { ...unselected, isSelected: true } : unselected)
  }
  if (current.start === null) return () => unselected

  const start = toAnchor(settings, current.start)
  const end = current.end === null ? null : toAnchor(settings, current.end)
  const previewAnchor = end === null && preview !== null ? toAnchor(settings, preview) : null
  const previewBounds = previewAnchor === null ? null : orderedPair(engine, previewAnchor, start)
  const previewFirst = previewBounds?.[0] ?? null
  const previewLast = previewBounds?.[1] ?? null

  return (day) => {
    const anchor = toAnchor(settings, day)
    const isRangeStart = engine.compare(anchor, start) === 0
    const isRangeEnd = end !== null && engine.compare(anchor, end) === 0
    const isInRange =
      end !== null && engine.compare(anchor, start) >= 0 && engine.compare(anchor, end) <= 0
    const isRangePreview =
      previewFirst !== null &&
      previewLast !== null &&
      !isRangeStart &&
      engine.compare(anchor, previewFirst) >= 0 &&
      engine.compare(anchor, previewLast) <= 0
    return {
      isSelected: isRangeStart || isInRange,
      isRangeStart,
      isRangeEnd,
      isInRange,
      isRangePreview,
    }
  }
}
