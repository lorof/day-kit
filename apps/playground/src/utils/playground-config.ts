import type {
  CalendarSystem,
  SelectionGranularity,
  SelectionMode,
  WeekNumbering,
} from '@day-kit/core'
import { browserTimeZone } from './catalog'
import type { EventDensity } from './sample-events'

export type WeekStart = 'locale' | '0' | '1' | '6'
export type EventSorting = 'default' | 'title'

export interface PlaygroundConfig {
  readonly calendarSystem: CalendarSystem
  readonly locale: string
  /** A secondary calendar shown under each day, or `'none'`. */
  readonly secondaryCalendar: CalendarSystem | 'none'
  /** Locale of the secondary calendar's labels; `'same'` uses `locale`. */
  readonly secondaryLocale: string
  /** Whole days to shift the primary and the secondary calendar by (e.g. Hijri moon sighting). */
  readonly dayAdjustment: number
  readonly secondaryDayAdjustment: number
  readonly timeZone: string
  readonly weekStartsOn: WeekStart
  readonly workweek: boolean
  readonly weekendFriday: boolean
  readonly weekNumbering: WeekNumbering
  readonly fixedWeeks: boolean
  readonly showOutsideDays: boolean
  readonly numberOfMonths: number
  readonly monthStep: number
  readonly yearCount: number
  readonly yearStep: number

  readonly selectionMode: SelectionMode
  readonly selectionGranularity: SelectionGranularity
  readonly selectionRequired: boolean
  readonly disableWeekends: boolean
  /** `YYYY-MM-DD` or empty. */
  readonly minDate: string
  readonly maxDate: string
  readonly minRangeLength: number
  readonly maxRangeLength: number
  readonly maxSelections: number

  readonly eventsEnabled: boolean
  readonly timedEvents: boolean
  readonly allDayEvents: boolean
  readonly multiDayEvents: boolean
  readonly overlappingEvents: boolean
  readonly density: EventDensity
  readonly maxEventLanes: number
  /** Month with events: as many lanes as fit the cell height (`useRowLaneLimit`). */
  readonly fitEventLanes: boolean
  readonly eventSorting: EventSorting
  readonly slotDurationMinutes: number
  readonly snapDurationMinutes: number
  readonly startTime: string
  readonly endTime: string

  readonly controlled: boolean
}

export const initialConfig: PlaygroundConfig = {
  calendarSystem: 'gregory',
  locale: 'en-US',
  secondaryCalendar: 'none',
  secondaryLocale: 'same',
  dayAdjustment: 0,
  secondaryDayAdjustment: 0,
  timeZone: browserTimeZone,
  weekStartsOn: 'locale',
  workweek: false,
  weekendFriday: false,
  weekNumbering: 'none',
  fixedWeeks: false,
  showOutsideDays: true,
  numberOfMonths: 1,
  monthStep: 1,
  yearCount: 12,
  yearStep: 12,

  selectionMode: 'range',
  selectionGranularity: 'day',
  selectionRequired: false,
  disableWeekends: false,
  minDate: '',
  maxDate: '',
  minRangeLength: 0,
  maxRangeLength: 0,
  maxSelections: 0,

  eventsEnabled: true,
  timedEvents: true,
  allDayEvents: true,
  multiDayEvents: true,
  overlappingEvents: true,
  density: 'normal',
  maxEventLanes: 3,
  fitEventLanes: false,
  eventSorting: 'default',
  slotDurationMinutes: 30,
  snapDurationMinutes: 15,
  startTime: '00:00',
  endTime: '24:00',

  controlled: false,
}

/** Keys that change the generated sample events. */
export const eventGenerationKeys = [
  'timedEvents',
  'allDayEvents',
  'multiDayEvents',
  'overlappingEvents',
  'density',
] as const satisfies readonly (keyof PlaygroundConfig)[]
