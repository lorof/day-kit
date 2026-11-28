import type { CalendarDate } from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { createDayStructure, decorateDay } from '../../models/day-cell'
import { stepDays } from '../../models/view-steps'
import type { CalendarContext, CalendarViewDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { DayModel } from '../../types/model-types'

export interface DayViewModel {
  readonly view: 'day'
  readonly day: DayModel
}

export interface DayViewApi {
  /** The active civil day. */
  readonly getDayModel: () => DayModel
}

export type DayViewFeatureTypes = StaticFeatureTypes<{
  api: DayViewApi
  views: 'day'
  viewModel: DayViewModel
}>

function getDayModel(context: CalendarContext): DayModel {
  const anchor = context.getAnchor()
  const settings = context.getSettings()
  const todayKey = context.engine.toKey(context.getToday())
  return context.memo(
    'day-model',
    [anchor, settings, todayKey, ...context.selection.getDecorationDependencies()],
    () => {
      const id = `day:${context.engine.toKey(anchor)}`
      const cell = decorateDay(context, createDayStructure(context, anchor, false), id, {
        todayKey,
      })
      const next: CalendarDate = context.engine.add(anchor, { days: 1 })
      const end = context.getDayDate(next).date
      return { ...cell, id, end, durationMinutes: (end.getTime() - cell.date.getTime()) / 60_000 }
    },
  )
}

const dayView: CalendarViewDefinition<DayViewModel> = {
  id: 'day',
  getPeriod: (context, anchor) => ({ start: anchor, end: context.engine.add(anchor, { days: 1 }) }),
  navigate: (context, request) => stepDays(context, request, 1),
  getModel: (context) => ({ view: 'day', day: getDayModel(context) }),
}

/** A single civil day. Time grids and events are added by their own features. */
export const dayViewFeature: CalendarFeature<DayViewFeatureTypes> =
  defineFeature<DayViewFeatureTypes>({
    name: 'day-view',
    views: [dayView],
    createApi: (context) => ({ getDayModel: () => getDayModel(context) }),
  })
