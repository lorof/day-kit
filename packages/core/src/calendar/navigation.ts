import { CalendarConfigurationError, type CalendarDate } from '@day-kit/date-engine'
import type {
  CalendarContext,
  CalendarDateRange,
  CalendarViewDefinition,
} from '../types/context-types'
import type { StateChangeReason } from '../types/state-types'

export interface Navigation {
  readonly next: () => void
  readonly previous: () => void
  readonly canNavigate: (direction: 1 | -1) => boolean
  readonly goToDay: (day: CalendarDate, reason: StateChangeReason) => void
}

interface NavigationMemory {
  readonly anchorKey: string
  readonly preferredDay: number
}

/** Whether a half-open period intersects the inclusive `[minDay, maxDay]` bounds. */
function intersectsBounds(context: CalendarContext, period: CalendarDateRange): boolean {
  const { engine } = context
  const { minDay, maxDay } = context.getSettings()
  if (maxDay !== undefined && engine.compare(period.start, maxDay) > 0) return false
  if (minDay !== undefined && engine.compare(period.end, minDay) <= 0) return false
  return true
}

function clampDay(context: CalendarContext, day: CalendarDate): CalendarDate {
  const { engine } = context
  const { minDay, maxDay, calendarSystem } = context.getSettings()
  if (minDay !== undefined && engine.compare(day, minDay) < 0)
    return engine.withCalendar(minDay, calendarSystem)
  if (maxDay !== undefined && engine.compare(day, maxDay) > 0)
    return engine.withCalendar(maxDay, calendarSystem)
  return day
}

/**
 * View-dependent navigation with a preserved day-of-month anchor: stepping from Jan 31 through
 * February lands on Mar 31, not Mar 28. The preferred day resets when the date is set directly.
 */
export function createNavigation(
  context: CalendarContext,
  getActiveView: () => CalendarViewDefinition,
): Navigation {
  let memory: NavigationMemory | undefined

  function preferredDay(anchor: CalendarDate): number {
    const key = context.engine.toKey(anchor)
    if (memory !== undefined && memory.anchorKey === key) return memory.preferredDay
    return context.engine.getDateFields(anchor).day
  }

  function target(direction: 1 | -1): CalendarDate {
    const anchor = context.getAnchor()
    return getActiveView().navigate(context, {
      anchor,
      direction,
      preferredDay: preferredDay(anchor),
    })
  }

  /**
   * The anchor after one step, or `undefined` when the step is impossible: the target period lies
   * outside the bounds, or clamping into the bounds would keep the visible period unchanged (e.g.
   * two months with `minDate` in the second one).
   */
  function plan(direction: 1 | -1): { next: CalendarDate; clamped: CalendarDate } | undefined {
    const view = getActiveView()
    const next = target(direction)
    if (!intersectsBounds(context, view.getPeriod(context, next))) return undefined
    const clamped = clampDay(context, next)
    const current = view.getPeriod(context, context.getAnchor())
    const stepped = view.getPeriod(context, clamped)
    if (context.engine.compare(stepped.start, current.start) === 0) return undefined
    return { next, clamped }
  }

  function canNavigate(direction: 1 | -1): boolean {
    return plan(direction) !== undefined
  }

  function step(direction: 1 | -1): void {
    const intended = preferredDay(context.getAnchor())
    const planned = plan(direction)
    if (planned === undefined) return
    const { next, clamped } = planned
    commitDay(clamped, 'navigate')
    memory =
      clamped === next
        ? { anchorKey: context.engine.toKey(clamped), preferredDay: intended }
        : undefined
  }

  function commitDay(day: CalendarDate, reason: StateChangeReason): void {
    context.updateSlices({ date: context.engine.withCalendar(day, 'iso8601') }, reason)
  }

  return {
    next: () => {
      step(1)
    },
    previous: () => {
      step(-1)
    },
    canNavigate,
    goToDay(day, reason) {
      memory = undefined
      commitDay(clampDay(context, day), reason)
    },
  }
}

export function requireView(
  views: ReadonlyMap<string, CalendarViewDefinition>,
  id: string,
): CalendarViewDefinition {
  const view = views.get(id)
  if (view === undefined) {
    throw new CalendarConfigurationError(
      `Unknown view "${id}". Installed views: ${[...views.keys()].join(', ')}.`,
    )
  }
  return view
}
