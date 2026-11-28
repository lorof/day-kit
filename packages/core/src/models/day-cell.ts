import type { CalendarDate, CalendarDateFields } from '@day-kit/date-engine'
import type { CalendarContext } from '../types/context-types'
import type { DayCell } from '../types/model-types'

/** Structural facts about a civil day, independent of locale, today and constraints. */
export interface DayStructure {
  readonly day: CalendarDate
  readonly dayKey: string
  readonly fields: CalendarDateFields
  readonly isOutsideMonth: boolean
}

export interface DayDecorationInput {
  readonly todayKey: string
}

export function createDayStructure(
  context: CalendarContext,
  day: CalendarDate,
  isOutsideMonth: boolean,
): DayStructure {
  const { engine } = context
  return { day, dayKey: engine.toKey(day), fields: engine.getDateFields(day), isOutsideMonth }
}

/** Whether `day` lies outside the inclusive `[minDay, maxDay]` bounds. */
export function isOutsideBounds(
  context: Pick<CalendarContext, 'engine' | 'getSettings'>,
  day: CalendarDate,
): boolean {
  const { engine } = context
  const { minDay, maxDay } = context.getSettings()
  return (
    (minDay !== undefined && engine.compare(day, minDay) < 0) ||
    (maxDay !== undefined && engine.compare(day, maxDay) > 0)
  )
}

/** Builds a public day cell: Dates, localized labels and status flags. */
export function decorateDay(
  context: CalendarContext,
  structure: DayStructure,
  gridId: string,
  input: DayDecorationInput,
): DayCell {
  const { date } = context.getDayDate(structure.day)
  const { weekendDays } = context.getSettings()
  const flags = context.selection.getFlags(structure.day)
  const day = structure.day
  return {
    id: `${gridId}/${structure.dayKey}`,
    dayKey: structure.dayKey,
    date,
    fields: structure.fields,
    label: context.formatDate(structure.day, { day: 'numeric' }),
    fullLabel: context.formatDate(structure.day, { dateStyle: 'full' }),
    isToday: structure.dayKey === input.todayKey,
    isWeekend: weekendDays.includes(structure.fields.dayOfWeek),
    isOutsideMonth: structure.isOutsideMonth,
    isSkipped: context.getDayDate(day).isSkipped,
    isDisabled: context.selection.isDayDisabled(day),
    isSelected: flags.isSelected,
    isRangeStart: flags.isRangeStart,
    isRangeEnd: flags.isRangeEnd,
    isInRange: flags.isInRange,
    isRangePreview: flags.isRangePreview,
    select: () => {
      context.selection.selectDay(day)
    },
  }
}
