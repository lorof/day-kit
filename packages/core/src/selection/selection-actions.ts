import type { CalendarDate } from '@day-kit/date-engine'
import type { CalendarSettings } from '../types/settings-types'
import {
  currentSelection,
  emptySelection,
  normalizeAnchors,
  periodStart,
  toAnchor,
  type InternalSelection,
} from './selection-model'

export interface SelectionEnvironment {
  readonly settings: CalendarSettings
  /** Whether the period of `anchor` may be selected (not disabled, skipped or out of bounds). */
  readonly isSelectable: (anchor: CalendarDate) => boolean
}

const granularityUnits = { day: 'days', month: 'months', year: 'years' } as const

function unit(settings: CalendarSettings): 'days' | 'months' | 'years' {
  return granularityUnits[settings.selectionGranularity]
}

function compare(settings: CalendarSettings, a: CalendarDate, b: CalendarDate): number {
  return settings.engine.compare(toAnchor(settings, a), toAnchor(settings, b))
}

/** Inclusive number of periods from `start` to `end`, counted with calendar arithmetic. */
export function rangeLength(
  settings: CalendarSettings,
  start: CalendarDate,
  end: CalendarDate,
): number {
  return (
    settings.engine.until(
      periodStart(settings, start),
      periodStart(settings, end),
      unit(settings),
    ) + 1
  )
}

function step(settings: CalendarSettings, anchor: CalendarDate, direction: 1 | -1): CalendarDate {
  const start = periodStart(settings, anchor)
  const next = settings.engine.add(start, { [unit(settings)]: direction })
  return settings.engine.withCalendar(next, 'iso8601')
}

/** Disabled periods strictly between `start` and `end`, in order. */
function disabledBetween(
  environment: SelectionEnvironment,
  start: CalendarDate,
  end: CalendarDate,
): CalendarDate[] {
  const { settings } = environment
  const result: CalendarDate[] = []
  for (
    let anchor = step(settings, start, 1);
    compare(settings, anchor, end) < 0;
    anchor = step(settings, anchor, 1)
  ) {
    if (!environment.isSelectable(anchor)) result.push(anchor)
  }
  return result
}

function withinLengthLimits(
  settings: CalendarSettings,
  start: CalendarDate,
  end: CalendarDate,
): boolean {
  const length = rangeLength(settings, start, end)
  if (settings.minRangeLength !== undefined && length < settings.minRangeLength) return false
  if (settings.maxRangeLength !== undefined && length > settings.maxRangeLength) return false
  return true
}

function completeRange(
  environment: SelectionEnvironment,
  start: CalendarDate,
  target: CalendarDate,
): InternalSelection | undefined {
  const { settings } = environment
  const forward = compare(settings, target, start) >= 0
  let first = forward ? start : target
  let last = forward ? target : start

  if (settings.rangeDisabledPolicy !== 'allow') {
    const disabled = disabledBetween(environment, first, last)
    if (disabled.length > 0) {
      if (settings.rangeDisabledPolicy === 'reject') return undefined
      // Truncate towards the fixed start of the range.
      if (forward) {
        const firstDisabled = disabled[0]
        if (firstDisabled !== undefined) last = step(settings, firstDisabled, -1)
      } else {
        const lastDisabled = disabled[disabled.length - 1]
        if (lastDisabled !== undefined) first = step(settings, lastDisabled, 1)
      }
    }
  }
  if (!withinLengthLimits(settings, first, last)) return undefined
  return { mode: 'range', start: toAnchor(settings, first), end: toAnchor(settings, last) }
}

/** Applies a selection gesture on `day`. Returns the unchanged selection when it is not allowed. */
export function selectDay(
  environment: SelectionEnvironment,
  selection: InternalSelection,
  day: CalendarDate,
): InternalSelection {
  const { settings } = environment
  const anchor = toAnchor(settings, day)
  const current = currentSelection(selection, settings)
  if (current.mode === 'none' || !environment.isSelectable(anchor)) return current

  switch (current.mode) {
    case 'single': {
      const same = current.value !== null && compare(settings, current.value, anchor) === 0
      if (same) return settings.selectionRequired ? current : { mode: 'single', value: null }
      return { mode: 'single', value: anchor }
    }
    case 'multiple': {
      const index = current.values.findIndex((value) => compare(settings, value, anchor) === 0)
      if (index >= 0) {
        if (settings.selectionRequired && current.values.length === 1) return current
        return {
          mode: 'multiple',
          values: current.values.filter((_, position) => position !== index),
        }
      }
      if (settings.maxSelections !== undefined && current.values.length >= settings.maxSelections) {
        return current
      }
      return { mode: 'multiple', values: normalizeAnchors(settings, [...current.values, anchor]) }
    }
    case 'range': {
      if (current.start === null || current.end !== null) {
        return { mode: 'range', start: anchor, end: null }
      }
      return completeRange(environment, current.start, anchor) ?? current
    }
  }
}

function rangeContains(
  settings: CalendarSettings,
  start: CalendarDate,
  end: CalendarDate | null,
  anchor: CalendarDate,
): boolean {
  if (end === null) return compare(settings, start, anchor) === 0
  return compare(settings, start, anchor) <= 0 && compare(settings, anchor, end) <= 0
}

export function deselectDay(
  settings: CalendarSettings,
  selection: InternalSelection,
  day: CalendarDate,
): InternalSelection {
  const anchor = toAnchor(settings, day)
  const current = currentSelection(selection, settings)
  switch (current.mode) {
    case 'none':
      return current
    case 'single':
      if (current.value === null || compare(settings, current.value, anchor) !== 0) return current
      return settings.selectionRequired ? current : emptySelection('single')
    case 'multiple': {
      const values = current.values.filter((value) => compare(settings, value, anchor) !== 0)
      if (values.length === current.values.length) return current
      if (settings.selectionRequired && values.length === 0) return current
      return { mode: 'multiple', values }
    }
    case 'range':
      if (current.start === null || !rangeContains(settings, current.start, current.end, anchor))
        return current
      return settings.selectionRequired ? current : emptySelection('range')
  }
}

export function clearSelection(
  settings: CalendarSettings,
  selection: InternalSelection,
): InternalSelection {
  const current = currentSelection(selection, settings)
  if (!settings.selectionRequired) return emptySelection(settings.selectionMode)
  const isEmpty =
    current.mode === 'none' ||
    (current.mode === 'single' && current.value === null) ||
    (current.mode === 'multiple' && current.values.length === 0) ||
    (current.mode === 'range' && current.start === null)
  return isEmpty ? emptySelection(settings.selectionMode) : current
}

export function isDaySelected(
  settings: CalendarSettings,
  selection: InternalSelection,
  day: CalendarDate,
): boolean {
  const anchor = toAnchor(settings, day)
  const current = currentSelection(selection, settings)
  switch (current.mode) {
    case 'none':
      return false
    case 'single':
      return current.value !== null && compare(settings, current.value, anchor) === 0
    case 'multiple':
      return current.values.some((value) => compare(settings, value, anchor) === 0)
    case 'range':
      return current.start !== null && rangeContains(settings, current.start, current.end, anchor)
  }
}
