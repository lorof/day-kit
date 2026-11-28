import type { PlaygroundCalendar } from './calendar-setup'

/** Whether a range has a start but no end yet (the only time a hover preview is meaningful). */
export function isAwaitingRangeEnd(calendar: PlaygroundCalendar): boolean {
  const selection = calendar.getSelection()
  if (selection === null || selection instanceof Date || Array.isArray(selection)) return false
  return 'end' in selection && selection.end === null
}
