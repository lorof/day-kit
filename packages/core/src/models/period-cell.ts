import type { CalendarDate } from '@day-kit/date-engine'
import type { CalendarContext, SelectionFlags } from '../types/context-types'
import type { PeriodCell } from '../types/model-types'

const unselected: SelectionFlags = {
  isSelected: false,
  isRangeStart: false,
  isRangeEnd: false,
  isInRange: false,
  isRangePreview: false,
}

/** Whether `[start, end)` lies entirely outside the inclusive `[minDay, maxDay]` bounds. */
export function isPeriodOutsideBounds(
  context: CalendarContext,
  start: CalendarDate,
  end: CalendarDate,
): boolean {
  const { engine } = context
  const { minDay, maxDay } = context.getSettings()
  return (
    (maxDay !== undefined && engine.compare(start, maxDay) > 0) ||
    (minDay !== undefined && engine.compare(end, minDay) <= 0)
  )
}

/** Builds the shared part of a month or year cell. */
export function decoratePeriodCell(
  context: CalendarContext,
  input: {
    readonly id: string
    readonly start: CalendarDate
    readonly end: CalendarDate
    readonly unit: 'month' | 'year'
    readonly label: string
    readonly todayKey: string
  },
): PeriodCell {
  const { engine } = context
  const settings = context.getSettings()
  const today = context.getToday()
  const matchesGranularity = settings.selectionGranularity === input.unit
  const flags = matchesGranularity ? context.selection.getFlags(input.start) : unselected
  const { start } = input
  return {
    id: input.id,
    start: context.getDayDate(start).date,
    end: context.getDayDate(input.end).date,
    label: input.label,
    isCurrent: engine.compare(start, today) <= 0 && engine.compare(today, input.end) < 0,
    isDisabled:
      isPeriodOutsideBounds(context, start, input.end) ||
      (matchesGranularity && !context.selection.isPeriodSelectable(start)),
    ...flags,
    select: () => {
      context.selection.selectDay(start)
    },
    goTo: () => {
      context.goToDay(start)
    },
  }
}
