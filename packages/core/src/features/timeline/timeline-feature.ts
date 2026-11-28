import {
  CalendarConfigurationError,
  instantFromDate,
  type CalendarDate,
  type Instant,
} from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { createDayStructure, decorateDay } from '../../models/day-cell'
import { stepDays, stepMonths, validatePositiveInteger } from '../../models/view-steps'
import type { CalendarContext, CalendarViewDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type {
  TimelineApi,
  TimelineGroup,
  TimelineModel,
  TimelineOptions,
  TimelineScale,
  TimelineTick,
} from './timeline-types'

export type TimelineFeatureTypes = StaticFeatureTypes<{
  options: TimelineOptions
  api: TimelineApi
  views: 'timeline'
  viewModel: TimelineModel
}>

type TimelineContext = CalendarContext<TimelineOptions>

const scales: readonly TimelineScale[] = ['hour', 'day', 'week', 'month']
const defaultLengths: Record<TimelineScale, number> = { hour: 1, day: 30, week: 12, month: 12 }
const hour = 3_600_000

interface TimelineSettings {
  readonly scale: TimelineScale
  readonly length: number
  readonly step: number
}

function timelineSettings(context: TimelineContext): TimelineSettings {
  const options = context.getOptions()
  const scale = options.timelineScale ?? 'day'
  const length = options.timelineLength ?? defaultLengths[scale]
  return { scale, length, step: options.timelineStep ?? length }
}

/** The first day of the period that contains `anchor`: the day, its week or its month. */
function periodStart(context: TimelineContext, anchor: CalendarDate): CalendarDate {
  const { scale } = timelineSettings(context)
  if (scale === 'week')
    return context.engine.startOfWeek(anchor, context.getSettings().weekStartsOn)
  if (scale === 'month') return context.engine.startOfMonth(anchor)
  return anchor
}

function periodEnd(context: TimelineContext, start: CalendarDate): CalendarDate {
  const { scale, length } = timelineSettings(context)
  if (scale === 'month') return context.engine.add(start, { months: length })
  return context.engine.add(start, { days: scale === 'week' ? 7 * length : length })
}

const earliest = (context: TimelineContext, a: CalendarDate, b: CalendarDate) =>
  context.engine.compare(a, b) <= 0 ? a : b
const latest = (context: TimelineContext, a: CalendarDate, b: CalendarDate) =>
  context.engine.compare(a, b) >= 0 ? a : b

/** Builds the axis of the period `[start, end)`. Calendar arithmetic goes through the engine. */
function buildTimeline(
  context: TimelineContext,
  start: CalendarDate,
  end: CalendarDate,
): TimelineModel {
  const { engine } = context
  const settings = context.getSettings()
  const { timeZone, calendarSystem } = settings
  const { scale } = timelineSettings(context)
  const unit = scale === 'hour' ? 'hour' : 'day'
  const today = context.getToday()
  const todayKey = engine.toKey(today)
  const startInstant = engine.getDayStart(start, timeZone).instant
  const dateOf = (day: CalendarDate) => context.getDayDate(day).date
  const positionOfDay = (day: CalendarDate): number =>
    unit === 'day'
      ? engine.until(start, day, 'days')
      : (engine.getDayStart(day, timeZone).instant - startInstant) / hour
  const length = positionOfDay(end)
  const contains = (from: CalendarDate, to: CalendarDate) =>
    engine.compare(from, today) <= 0 && engine.compare(today, to) < 0

  const gridId = `timeline:${engine.toKey(start)}`
  const dayCount = engine.until(start, end, 'days')
  const dayDates = Array.from({ length: dayCount }, (_, index) =>
    engine.add(start, { days: index }),
  )
  const days = dayDates.map((day) =>
    decorateDay(context, createDayStructure(context, day, false), gridId, { todayKey }),
  )

  /** A band `[from, to)` clipped to the period. */
  const band = (
    id: string,
    from: CalendarDate,
    to: CalendarDate,
    label: string,
    fieldsOf: CalendarDate,
  ): TimelineGroup => {
    const clippedStart = latest(context, from, start)
    const clippedEnd = earliest(context, to, end)
    const position = positionOfDay(clippedStart)
    return {
      id,
      start: dateOf(clippedStart),
      end: dateOf(clippedEnd),
      position,
      size: positionOfDay(clippedEnd) - position,
      label,
      fields: engine.getDateFields(fieldsOf),
    }
  }

  const ticks = buildTicks()

  function buildTicks(): TimelineTick[] {
    if (scale === 'hour') return hourTicks()
    if (scale === 'day') {
      return days.map((cell, index) => {
        const day = dayDates[index] ?? start
        return {
          id: cell.id,
          start: cell.date,
          end: dateOf(engine.add(day, { days: 1 })),
          position: index,
          size: 1,
          label: cell.label,
          isCurrent: cell.isToday,
          day: cell,
        }
      })
    }
    const result: TimelineTick[] = []
    for (let from = start; engine.compare(from, end) < 0;) {
      const next =
        scale === 'week' ? engine.add(from, { days: 7 }) : engine.add(from, { months: 1 })
      const to = earliest(context, next, end)
      const position = positionOfDay(from)
      result.push({
        id: `${scale}:${engine.toKey(from)}`,
        start: dateOf(from),
        end: dateOf(to),
        position,
        size: positionOfDay(to) - position,
        label:
          scale === 'week'
            ? context.formatDateRange(from, engine.add(to, { days: -1 }), {
                month: 'short',
                day: 'numeric',
              })
            : context.formatDate(from, { month: 'short' }),
        isCurrent: contains(from, to),
      })
      from = next
    }
    return result
  }

  /** Every wall-clock hour of the period: a repeated hour twice, a skipped hour not at all. */
  function hourTicks(): TimelineTick[] {
    const boundaries = new Set<Instant>()
    for (const day of dayDates) {
      for (let wallHour = 0; wallHour < 24; wallHour++) {
        const resolution = engine.resolveLocalDateTime(
          engine.createLocalDateTime(day, { hour: wallHour, minute: 0 }),
          timeZone,
        )
        if (resolution.kind === 'unique') boundaries.add(resolution.instant)
        if (resolution.kind === 'repeated') {
          boundaries.add(resolution.earlier)
          boundaries.add(resolution.later)
        }
      }
    }
    const endInstant = engine.getDayStart(end, timeZone).instant
    const sorted = [...boundaries].filter((instant) => instant < endInstant).sort((a, b) => a - b)
    return sorted.map((instant, index) => {
      const next = sorted[index + 1] ?? endInstant
      return {
        id: `hour:${String(instant)}`,
        start: new Date(instant),
        end: new Date(next),
        position: (instant - startInstant) / hour,
        size: (next - instant) / hour,
        label: context.formatInstant(instant, { hour: 'numeric' }),
        isCurrent: false,
      }
    })
  }

  /** The months (or years) of a calendar that overlap the period. */
  function periods(
    first: CalendarDate,
    unitOf: 'months' | 'years',
    toPrimary: (date: CalendarDate) => CalendarDate,
    label: (date: CalendarDate) => string,
  ): TimelineGroup[] {
    const result: TimelineGroup[] = []
    for (let from = first; engine.compare(toPrimary(from), end) < 0;) {
      const next = engine.add(from, { [unitOf]: 1 })
      result.push(
        band(`group:${engine.toKey(from)}`, toPrimary(from), toPrimary(next), label(from), from),
      )
      from = next
    }
    return result
  }

  const primaryLabel = (format: Intl.DateTimeFormatOptions) => (date: CalendarDate) =>
    context.formatDate(date, format)
  const sameCalendar = (date: CalendarDate) => date
  const groups =
    scale === 'hour'
      ? dayDates.map((day) =>
          band(
            `day:${engine.toKey(day)}`,
            day,
            engine.add(day, { days: 1 }),
            context.formatDate(day, { weekday: 'short', month: 'short', day: 'numeric' }),
            day,
          ),
        )
      : periods(
          scale === 'month' ? engine.startOfYear(start) : engine.startOfMonth(start),
          scale === 'month' ? 'years' : 'months',
          sameCalendar,
          primaryLabel(
            scale === 'month' ? { year: 'numeric' } : { month: 'long', year: 'numeric' },
          ),
        )

  const secondaryGroups = settings.secondaryCalendars.map((secondary) =>
    periods(
      engine.startOfMonth(engine.withCalendar(start, secondary.calendarSystem)),
      'months',
      (date) => engine.withCalendar(date, calendarSystem),
      (date) => context.formatDate(date, { month: 'long', year: 'numeric' }, secondary),
    ),
  )

  return {
    view: 'timeline',
    scale,
    unit,
    start: dateOf(start),
    end: dateOf(end),
    length,
    label:
      scale === 'month'
        ? context.formatDateRange(start, engine.add(end, { days: -1 }), {
            month: 'short',
            year: 'numeric',
          })
        : context.formatDateRange(start, engine.add(end, { days: -1 }), {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
    ticks,
    days,
    groups,
    secondaryGroups,
  }
}

function getTimeline(context: TimelineContext): TimelineModel {
  const { engine } = context
  const start = periodStart(context, context.getAnchor())
  const end = periodEnd(context, start)
  const options = context.getOptions()
  return context.memo(
    'timeline',
    [
      engine.toKey(start),
      context.getSettings(),
      options.timelineScale,
      options.timelineLength,
      engine.toKey(context.getToday()),
      ...context.selection.getDecorationDependencies(),
    ],
    () => buildTimeline(context, start, end),
  )
}

const timelineView: CalendarViewDefinition<TimelineModel, TimelineOptions> = {
  id: 'timeline',
  getPeriod: (context, anchor) => {
    const start = periodStart(context, anchor)
    return { start, end: periodEnd(context, start) }
  },
  navigate(context, request) {
    const { scale, step } = timelineSettings(context)
    if (scale === 'month') return stepMonths(context, request, step)
    return stepDays(context, request, scale === 'week' ? 7 * step : step)
  },
  getModel: getTimeline,
}

/**
 * A horizontal time axis (view `timeline`) for Gantt charts, resource schedules and timelines. The
 * axis is measured in civil days (or hours on the hour scale), so months of any calendar system get
 * their real width and DST days stay one day wide. Positions are numbers, not pixels.
 */
export const timelineFeature: CalendarFeature<TimelineFeatureTypes> =
  defineFeature<TimelineFeatureTypes>({
    name: 'timeline',
    views: [timelineView],
    validateOptions(options) {
      if (options.timelineScale !== undefined && !scales.includes(options.timelineScale)) {
        throw new CalendarConfigurationError(
          `timelineScale must be one of ${scales.join(', ')}; received "${options.timelineScale}".`,
        )
      }
      validatePositiveInteger(options.timelineLength, 'timelineLength')
      validatePositiveInteger(options.timelineStep, 'timelineStep')
    },
    createApi: (context) => {
      function axis() {
        const { engine } = context
        const { timeZone } = context.getSettings()
        const start = periodStart(context, context.getAnchor())
        return {
          start,
          unit: timelineSettings(context).scale === 'hour' ? 'hour' : 'day',
          startInstant: engine.getDayStart(start, timeZone).instant,
        } as const
      }
      return {
        getTimeline: () => getTimeline(context),
        getTimelinePosition(date) {
          const { engine } = context
          const { timeZone, calendarSystem } = context.getSettings()
          const { start, unit, startInstant } = axis()
          const instant = instantFromDate(date, 'getTimelinePosition(date)')
          if (unit === 'hour') return (instant - startInstant) / hour
          const day = engine.toCalendarDate(instant, timeZone, calendarSystem)
          const dayStart = engine.getDayStart(day, timeZone).instant
          const dayEnd = engine.getDayStart(engine.add(day, { days: 1 }), timeZone).instant
          return engine.until(start, day, 'days') + (instant - dayStart) / (dayEnd - dayStart)
        },
        getTimelineInstant(position) {
          const { engine } = context
          const { timeZone } = context.getSettings()
          const { start, unit, startInstant } = axis()
          if (unit === 'hour') return new Date(Math.round(startInstant + position * hour))
          const index = Math.floor(position)
          const day = engine.add(start, { days: index })
          const dayStart = engine.getDayStart(day, timeZone).instant
          const dayEnd = engine.getDayStart(engine.add(day, { days: 1 }), timeZone).instant
          return new Date(Math.round(dayStart + (position - index) * (dayEnd - dayStart)))
        },
      }
    },
  })
