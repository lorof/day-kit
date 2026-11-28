import type { CalendarDate } from '@day-kit/date-engine'
import { isOutsideBounds } from '../models/day-cell'
import type { CalendarContext, SelectionFlags, SelectionServices } from '../types/context-types'
import type {
  DisabledDateContext,
  SelectionApi,
  SelectionMode,
  SelectionOptions,
  SelectionValue,
} from '../types/selection-types'
import {
  clearSelection,
  deselectDay,
  isDaySelected,
  selectDay,
  type SelectionEnvironment,
} from './selection-actions'
import { createSelectionFlagsLookup } from './selection-flags'
import { periodStart, selectionSlice, type InternalSelection } from './selection-model'

type SelectionContext = Omit<CalendarContext<SelectionOptions<SelectionMode>>, 'selection'>

export interface SelectionRuntime {
  readonly services: SelectionServices
  readonly api: SelectionApi<SelectionMode>
}

/** Selection services and instance API over the `selection` and `rangePreview` slices. */
export function createSelection(
  context: SelectionContext,
  getPublicSelection: () => unknown,
  getCurrentDay: (date: Date, label: string) => CalendarDate,
): SelectionRuntime {
  const { engine } = context

  function predicate(day: CalendarDate, granularity: DisabledDateContext['granularity']): boolean {
    const isDateDisabled = context.getOptions().isDateDisabled
    if (isDateDisabled === undefined) return false
    const fields = engine.getDateFields(day)
    return isDateDisabled(context.getDayDate(day).date, {
      fields,
      dayKey: engine.toKey(day),
      granularity,
      isWeekend: context.getSettings().weekendDays.includes(fields.dayOfWeek),
    })
  }

  function isDayDisabled(day: CalendarDate): boolean {
    return (
      context.getDayDate(day).isSkipped || isOutsideBounds(context, day) || predicate(day, 'day')
    )
  }

  function isPeriodSelectable(day: CalendarDate): boolean {
    const settings = context.getSettings()
    if (settings.selectionGranularity === 'day') {
      return !isDayDisabled(engine.withCalendar(day, settings.calendarSystem))
    }
    const start = periodStart(settings, day)
    const period = engine.getPeriod(start, settings.selectionGranularity)
    const last = engine.add(period.end, { days: -1 })
    const { minDay, maxDay } = settings
    if (maxDay !== undefined && engine.compare(period.start, maxDay) > 0) return false
    if (minDay !== undefined && engine.compare(last, minDay) < 0) return false
    return !predicate(start, settings.selectionGranularity)
  }

  function environment(): SelectionEnvironment {
    return { settings: context.getSettings(), isSelectable: isPeriodSelectable }
  }

  function current(): InternalSelection {
    return context.getSliceValue('selection') as InternalSelection
  }

  function getFlags(day: CalendarDate): SelectionFlags {
    const settings = context.getSettings()
    const selection = current()
    const preview = context.getSliceValue('rangePreview') as CalendarDate | null
    const lookup = context.memo('selection-flags', [settings, selection, preview], () =>
      createSelectionFlagsLookup(settings, selection, preview),
    )
    return lookup(day)
  }

  function applySelect(day: CalendarDate): void {
    const next = selectDay(environment(), current(), day)
    const completesRange = next.mode === 'range' && next.end !== null
    context.batch(() => {
      context.updateSlices({ selection: next }, 'select')
      if (completesRange) context.updateSlices({ rangePreview: null }, 'select')
    })
  }

  const api: SelectionApi<SelectionMode> = {
    select(date) {
      applySelect(getCurrentDay(date, 'select(date)'))
    },
    deselect(date) {
      const next = deselectDay(
        context.getSettings(),
        current(),
        getCurrentDay(date, 'deselect(date)'),
      )
      context.updateSlices({ selection: next }, 'deselect')
    },
    clearSelection() {
      context.updateSlices(
        { selection: clearSelection(context.getSettings(), current()) },
        'clear-selection',
      )
    },
    setSelection(value: SelectionValue<SelectionMode>) {
      const decoded = selectionSlice.decode(value, { settings: context.getSettings() })
      context.updateSlices({ selection: decoded }, 'set-selection')
    },
    getSelection: () => getPublicSelection() as SelectionValue<SelectionMode>,
    isSelected: (date) =>
      isDaySelected(context.getSettings(), current(), getCurrentDay(date, 'isSelected(date)')),
    isSelectable: (date) => isPeriodSelectable(getCurrentDay(date, 'isSelectable(date)')),
    setRangePreview(date) {
      const preview =
        date === null
          ? null
          : engine.withCalendar(getCurrentDay(date, 'setRangePreview(date)'), 'iso8601')
      context.updateSlices({ rangePreview: preview }, 'range-preview')
    },
  }

  return {
    services: {
      isDayDisabled,
      isPeriodSelectable,
      getFlags,
      selectDay: applySelect,
      getDecorationDependencies: () => [
        current(),
        context.getSliceValue('rangePreview'),
        context.getOptions().isDateDisabled,
      ],
    },
    api,
  }
}
