// Type-level consumer check against the published declarations (no source condition).
import {
  createCalendar,
  eventsFeature,
  monthViewFeature,
  type EventModel,
  type RangeSelection,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { dependencyPoints, ganttFeature, type GanttRow } from '@day-kit/gantt'
import { useCalendar, useRowLaneLimit } from '@day-kit/react'
import { createRowLaneLimit, createSvelteCalendar } from '@day-kit/svelte'
import { useCalendar as useVueCalendar, useRowLaneLimit as useVueRowLaneLimit } from '@day-kit/vue'

interface Appointment {
  readonly uuid: string
  readonly startsAt: Date
}
const appointments = eventsFeature<Appointment>()
const calendar = createCalendar({
  dateEngine: createTemporalDateEngine(),
  features: [monthViewFeature, appointments],
  selectionMode: 'range',
  events: [],
  getEventId: (event) => event.uuid,
  getEventStart: (event) => event.startsAt,
})
export const selection: RangeSelection = calendar.getSelection()
export const events: readonly EventModel<Appointment>[] = calendar.getEvents()
createCalendar({
  dateEngine: createTemporalDateEngine(),
  features: [monthViewFeature],
  // @ts-expect-error unknown option
  fixedWeekz: true,
})
export const hook: typeof useCalendar = useCalendar
export const vueHook: typeof useVueCalendar = useVueCalendar
// The Vue adapter infers the calendar type through a getter as well.
export function vueGetterInference(): 'month' {
  return useVueCalendar(() => ({
    dateEngine: createTemporalDateEngine(),
    features: [monthViewFeature] as const,
  })).getView()
}
export const svelteHook: typeof createSvelteCalendar = createSvelteCalendar
// The Svelte adapter infers the calendar type through a getter as well.
export function svelteGetterInference(): 'month' {
  return createSvelteCalendar(() => ({
    dateEngine: createTemporalDateEngine(),
    features: [monthViewFeature] as const,
  })).getView()
}

export const gantt: typeof ganttFeature = ganttFeature
export const points: typeof dependencyPoints = dependencyPoints
export type Row = GanttRow<{ readonly id: string; readonly start: Date }>

export const laneLimits: readonly [
  typeof useRowLaneLimit,
  typeof useVueRowLaneLimit,
  typeof createRowLaneLimit,
] = [useRowLaneLimit, useVueRowLaneLimit, createRowLaneLimit]
