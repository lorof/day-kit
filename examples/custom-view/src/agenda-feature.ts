import {
  defineFeature,
  type CalendarFeature,
  type CalendarViewDefinition,
  type StaticFeatureTypes,
} from '@day-kit/core'

export interface AgendaModel {
  readonly view: 'agenda'
  readonly days: readonly { readonly dayKey: string; readonly date: Date; readonly label: string }[]
}

type AgendaTypes = StaticFeatureTypes<{
  options: { agendaDays?: number }
  views: 'agenda'
  viewModel: AgendaModel
}>

const agendaView: CalendarViewDefinition<AgendaModel, { agendaDays?: number }> = {
  id: 'agenda',
  getPeriod: (context, anchor) => ({
    start: anchor,
    end: context.engine.add(anchor, { days: context.getOptions().agendaDays ?? 7 }),
  }),
  navigate: (context, { anchor, direction }) =>
    context.engine.add(anchor, { days: direction * (context.getOptions().agendaDays ?? 7) }),
  getModel(context) {
    const { engine } = context
    const length = context.getOptions().agendaDays ?? 7
    const days = Array.from({ length }, (_, offset) => {
      const day = engine.add(context.getAnchor(), { days: offset })
      return {
        dayKey: engine.toKey(day),
        date: context.getDayDate(day).date,
        label: context.formatDate(day, { weekday: 'long', day: 'numeric' }),
      }
    })
    return { view: 'agenda', days }
  },
}

/** A custom view: `agenda` joins `setView()`, `getViewModel()` and the options' types. */
export const agendaFeature: CalendarFeature<AgendaTypes> = defineFeature<AgendaTypes>({
  name: 'agenda',
  views: [agendaView],
})
