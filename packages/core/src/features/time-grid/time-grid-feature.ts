import {
  CalendarConfigurationError,
  instantFromDate,
  type CalendarDate,
} from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { validatePositiveInteger } from '../../models/view-steps'
import type { CalendarContext } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import { buildTimeGridColumn, type TimeGridSettings } from './build-time-grid'
import type { TimeGridApi, TimeGridColumn, TimeGridModel, TimeGridOptions } from './time-grid-types'
import { parseWallTime } from './wall-time'

export type TimeGridFeatureTypes = StaticFeatureTypes<{
  options: TimeGridOptions
  api: TimeGridApi
}>

type TimeGridContext = CalendarContext<TimeGridOptions>

const defaultSlotDuration = 30

function gridSettings(options: TimeGridOptions): TimeGridSettings {
  return {
    slotDurationMinutes: options.slotDurationMinutes ?? defaultSlotDuration,
    startMinutes: parseWallTime(options.startTime ?? '00:00', 'startTime'),
    endMinutes: parseWallTime(options.endTime ?? '24:00', 'endTime'),
    disambiguation: options.timeDisambiguation ?? 'compatible',
  }
}

function getColumn(context: TimeGridContext, day: CalendarDate): TimeGridColumn {
  const options = context.getOptions()
  const settings = context.getSettings()
  return context.memo(
    `time-grid-column:${context.engine.toKey(day)}`,
    [
      settings,
      options.slotDurationMinutes,
      options.startTime,
      options.endTime,
      options.timeDisambiguation,
    ],
    () => buildTimeGridColumn(context, day, gridSettings(options)),
  )
}

function getTimeGrid(context: TimeGridContext): TimeGridModel {
  const { engine } = context
  const options = context.getOptions()
  const { timeZone, calendarSystem } = context.getSettings()
  const { period } = context.getVisibleRange()
  const end = instantFromDate(period.end)
  const columns: TimeGridColumn[] = []
  for (
    let day = engine.toCalendarDate(instantFromDate(period.start), timeZone, calendarSystem);
    engine.getDayStart(day, timeZone).instant < end;
    day = engine.add(day, { days: 1 })
  ) {
    const visible = options.visibleWeekdays
    if (visible === undefined || visible.includes(engine.getDateFields(day).dayOfWeek)) {
      columns.push(getColumn(context, day))
    }
  }
  const slotDurationMinutes = options.slotDurationMinutes ?? defaultSlotDuration
  return context.memo('time-grid', columns, () => ({
    slotDurationMinutes,
    snapDurationMinutes: options.snapDurationMinutes ?? slotDurationMinutes,
    startTime: options.startTime ?? '00:00',
    endTime: options.endTime ?? '24:00',
    columns,
  }))
}

/**
 * DST-aware time grids for day and week schedulers. Slots, offsets and event layout share one
 * elapsed-time axis per column (design decision: DST and time slots).
 */
export const timeGridFeature: CalendarFeature<TimeGridFeatureTypes> =
  defineFeature<TimeGridFeatureTypes>({
    name: 'time-grid',
    validateOptions(options) {
      validatePositiveInteger(options.slotDurationMinutes, 'slotDurationMinutes')
      validatePositiveInteger(options.snapDurationMinutes, 'snapDurationMinutes')
      const settings = gridSettings(options)
      if (settings.startMinutes >= settings.endMinutes) {
        throw new CalendarConfigurationError(
          'startTime must be before endTime (overnight grids are not supported).',
        )
      }
    },
    createApi: (context) => ({
      getTimeGrid: () => getTimeGrid(context),
      getTimeGridColumn(date) {
        const { timeZone, calendarSystem } = context.getSettings()
        const day = context.engine.toCalendarDate(
          instantFromDate(date, 'date'),
          timeZone,
          calendarSystem,
        )
        return getColumn(context, day)
      },
      getTimeGridInstant(column, offsetMinutes) {
        const start = column.start.getTime()
        const end = column.end.getTime()
        return new Date(Math.min(Math.max(start + offsetMinutes * 60_000, start), end))
      },
    }),
  })
