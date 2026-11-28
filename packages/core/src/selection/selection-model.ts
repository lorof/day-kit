import { dateFromInstant, instantFromDate, type CalendarDate } from '@day-kit/date-engine'
import type { SliceContext, StateSliceDefinition } from '../types/context-types'
import type { RangeSelection, SelectionGranularity, SelectionMode } from '../types/selection-types'
import type { CalendarSettings } from '../types/settings-types'
import type { StateChange } from '../types/state-types'

/**
 * Internal selection. Values are *period anchors*: ISO-calendar handles of the start of the selected
 * day, month or year at selection time. Month and year anchors are reinterpreted in the active
 * calendar system on read (design decision: switching calendar and time zone).
 */
export type InternalSelection =
  | { readonly mode: 'none' }
  | { readonly mode: 'single'; readonly value: CalendarDate | null }
  | { readonly mode: 'multiple'; readonly values: readonly CalendarDate[] }
  | {
      readonly mode: 'range'
      readonly start: CalendarDate | null
      readonly end: CalendarDate | null
    }

export function emptySelection(mode: SelectionMode): InternalSelection {
  switch (mode) {
    case 'none':
      return { mode }
    case 'single':
      return { mode, value: null }
    case 'multiple':
      return { mode, values: [] }
    case 'range':
      return { mode, start: null, end: null }
  }
}

/** The selection for the active mode; a selection made in another mode reads as empty. */
export function currentSelection(
  selection: InternalSelection,
  settings: CalendarSettings,
): InternalSelection {
  return selection.mode === settings.selectionMode
    ? selection
    : emptySelection(settings.selectionMode)
}

/** The start of the granularity period containing `day`, in the active calendar. */
export function periodStart(
  settings: CalendarSettings,
  day: CalendarDate,
  granularity: SelectionGranularity = settings.selectionGranularity,
): CalendarDate {
  const { engine } = settings
  const active = engine.withCalendar(day, settings.calendarSystem)
  if (granularity === 'month') return engine.startOfMonth(active)
  if (granularity === 'year') return engine.startOfYear(active)
  return active
}

/** Normalizes any day into an ISO-calendar period anchor. */
export function toAnchor(settings: CalendarSettings, day: CalendarDate): CalendarDate {
  return settings.engine.withCalendar(periodStart(settings, day), 'iso8601')
}

export function anchorFromDate(
  settings: CalendarSettings,
  date: Date,
  label: string,
): CalendarDate {
  const day = settings.engine.toCalendarDate(
    instantFromDate(date, label),
    settings.timeZone,
    settings.calendarSystem,
  )
  return toAnchor(settings, day)
}

/** Public Date of an anchor: the start of the period containing it in the active calendar. */
export function anchorToDate(settings: CalendarSettings, anchor: CalendarDate): Date {
  const start = periodStart(settings, anchor)
  return dateFromInstant(settings.engine.getDayStart(start, settings.timeZone).instant)
}

export function compareAnchors(
  settings: CalendarSettings,
  a: CalendarDate,
  b: CalendarDate,
): number {
  return settings.engine.compare(toAnchor(settings, a), toAnchor(settings, b))
}

function sameAnchor(
  settings: CalendarSettings,
  a: CalendarDate | null,
  b: CalendarDate | null,
): boolean {
  if (a === null || b === null) return a === b
  return compareAnchors(settings, a, b) === 0
}

/** Sorted, de-duplicated anchors. */
export function normalizeAnchors(
  settings: CalendarSettings,
  anchors: readonly CalendarDate[],
): readonly CalendarDate[] {
  const sorted = anchors
    .map((anchor) => toAnchor(settings, anchor))
    .sort((a, b) => settings.engine.compare(a, b))
  return sorted.filter((anchor, index) => {
    const previous = sorted[index - 1]
    return previous === undefined || settings.engine.compare(previous, anchor) !== 0
  })
}

function isSameDate(a: Date | null, b: Date | null): boolean {
  return a === null || b === null ? a === b : a.getTime() === b.getTime()
}

export function isSamePublicSelection(a: unknown, b: unknown): boolean {
  if (a instanceof Date || b instanceof Date || a === null || b === null) {
    return a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return (
      a.length === b.length &&
      a.every((value: unknown, index) => {
        const other: unknown = b[index]
        return value instanceof Date && other instanceof Date && value.getTime() === other.getTime()
      })
    )
  }
  if (isRangeValue(a) && isRangeValue(b)) {
    return isSameDate(a.start, b.start) && isSameDate(a.end, b.end)
  }
  return Object.is(a, b)
}

function isRangeValue(value: unknown): value is NonNullable<RangeSelection> {
  return (
    typeof value === 'object' && value !== null && 'start' in value && value.start instanceof Date
  )
}

interface SelectionSliceOptions {
  onSelectionChange?(value: unknown, change: StateChange): void
}

function decodeSelection(value: unknown, context: SliceContext): InternalSelection {
  const { settings } = context
  const mode = settings.selectionMode
  const anchor = (date: unknown, label: string): CalendarDate => {
    if (!(date instanceof Date)) throw new TypeError(`${label} must be a Date.`)
    return anchorFromDate(settings, date, label)
  }
  switch (mode) {
    case 'none':
      return { mode }
    case 'single':
      return {
        mode,
        value: value === null || value === undefined ? null : anchor(value, 'selection'),
      }
    case 'multiple': {
      if (!Array.isArray(value)) throw new TypeError('selection must be an array in multiple mode.')
      const anchors = value.map((date: unknown, index) => anchor(date, `selection[${index}]`))
      return { mode, values: normalizeAnchors(settings, anchors) }
    }
    case 'range': {
      if (value === null || value === undefined) return { mode, start: null, end: null }
      if (!isRangeValue(value))
        throw new TypeError('selection must be { start, end } in range mode.')
      const start = anchor(value.start, 'selection.start')
      const end = value.end === null ? null : anchor(value.end, 'selection.end')
      if (end !== null && settings.engine.compare(end, start) < 0)
        return { mode, start: end, end: start }
      return { mode, start, end }
    }
  }
}

function encodeSelection(selection: InternalSelection, context: SliceContext): unknown {
  const { settings } = context
  const current = currentSelection(selection, settings)
  switch (current.mode) {
    case 'none':
      return null
    case 'single':
      return current.value === null ? null : anchorToDate(settings, current.value)
    case 'multiple':
      return Object.freeze(current.values.map((value) => anchorToDate(settings, value)))
    case 'range':
      if (current.start === null) return null
      return Object.freeze({
        start: anchorToDate(settings, current.start),
        end: current.end === null ? null : anchorToDate(settings, current.end),
      })
  }
}

export function isSameSelection(
  a: InternalSelection,
  b: InternalSelection,
  settings: CalendarSettings,
): boolean {
  if (a === b) return true
  if (a.mode !== b.mode) return false
  const left = currentSelection(a, settings)
  const right = currentSelection(b, settings)
  if (left.mode === 'single' && right.mode === 'single')
    return sameAnchor(settings, left.value, right.value)
  if (left.mode === 'multiple' && right.mode === 'multiple') {
    return (
      left.values.length === right.values.length &&
      left.values.every((value, index) => {
        const other = right.values[index]
        return other !== undefined && sameAnchor(settings, value, other)
      })
    )
  }
  if (left.mode === 'range' && right.mode === 'range') {
    return (
      sameAnchor(settings, left.start, right.start) && sameAnchor(settings, left.end, right.end)
    )
  }
  return left.mode === right.mode
}

export const selectionSlice: StateSliceDefinition<
  unknown,
  InternalSelection,
  SelectionSliceOptions
> = {
  key: 'selection',
  getInitial: (context) => emptySelection(context.settings.selectionMode),
  decode: decodeSelection,
  encode: encodeSelection,
  equals: (a, b, context) => isSameSelection(a, b, context.settings),
  isPublicEqual: isSamePublicSelection,
  notify(value, change, options) {
    options.onSelectionChange?.(value, change)
  },
}

export const rangePreviewSlice: StateSliceDefinition<Date | null, CalendarDate | null> = {
  key: 'rangePreview',
  getInitial: () => null,
  decode: (value, context) =>
    value === null
      ? null
      : context.settings.engine.toCalendarDate(
          instantFromDate(value, 'rangePreview'),
          context.settings.timeZone,
          'iso8601',
        ),
  encode: (value, context) =>
    value === null
      ? null
      : dateFromInstant(
          context.settings.engine.getDayStart(value, context.settings.timeZone).instant,
        ),
  equals: (a, b, context) =>
    a === null || b === null ? a === b : context.settings.engine.equals(a, b),
}
