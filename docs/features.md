# Features

> Status: **implemented**. Option and method details are in [public-api.md](public-api.md); the design is
> in [feature composition](design-decisions.md#feature-composition) and [tree-shaking](design-decisions.md#tree-shaking).

A calendar is core plus the features you pass in `features`. Core always contains state, navigation,
localization, the visible range and date selection. Everything else is a feature: views, events, the time
grid, layout and interactions.

## Built-in features

| Feature                            | Adds                                                                              | Depends on                            |
| ---------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------- |
| `dayViewFeature`                   | view `day`, `getDayModel()`                                                       |                                       |
| `weekViewFeature`                  | view `week`, `getWeekModel()`                                                     |                                       |
| `monthViewFeature`                 | view `month`, `getMonthModel()`, `getMonthModels()`                               |                                       |
| `monthPickerViewFeature`           | view `month-picker`, `getMonthPickerModel()`                                      |                                       |
| `yearViewFeature`                  | view `year`, `getYearModel()`                                                     | `monthViewFeature`                    |
| `yearsViewFeature`                 | view `years`, `getYearsModel()`                                                   |                                       |
| `timeGridFeature`                  | `getTimeGrid()`, `getTimeGridColumn()`, `getTimeGridInstant()`                    |                                       |
| `eventsFeature<TEvent>()`          | event options and accessors, queries, segments                                    |                                       |
| `eventLayoutFeature(events)`       | `getTimedEventLayout()`, `getRowEventLayout()`                                    | the events feature                    |
| `timelineFeature`                  | view `timeline`, `getTimeline()`, `getTimelinePosition()`, `getTimelineInstant()` |                                       |
| `timelineLayoutFeature(events)`    | `getTimelineLayout({ filter })`                                                   | the events feature, `timelineFeature` |
| `eventInteractionsFeature(events)` | move, resize, create, delete, select; sessions and the `interactionPreview` slice | the events feature                    |

Factories (`eventsFeature<TEvent>()`, `eventLayoutFeature(events)`, …) exist because their types depend on
your event type. Call them once at module scope and reuse the result.

## Composition rules

- **Stable list.** `features` is fixed for the calendar's lifetime. Define it at module scope (React
  compares it element by element).
- **Explicit dependencies.** A missing dependency, a duplicate feature or two features with the same API
  name throw `CalendarConfigurationError` at creation. Dependencies are never added automatically.
- **Inferred types.** The calendar type is computed from the list: `getView()` is the union of installed
  view ids, `getViewModel()` the union of their models (discriminated by `view`), and options of features
  that are not installed are compile errors.

## Presets

There are no preset objects. A preset is an array you own. These are the combinations measured in
[performance.md](performance.md):

| Use case                   | Engine                        | Features                                                                                                                          | Total gzip |
| -------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Date or range picker       | `createGregorianDateEngine()` | `monthViewFeature` (+ `monthPickerViewFeature`, `yearsViewFeature` for fast jumps)                                                | 31.0 kB    |
| Week scheduler             | `createGregorianDateEngine()` | `dayViewFeature`, `weekViewFeature`, `timeGridFeature`, `eventsFeature()`, `eventLayoutFeature(…)`, `eventInteractionsFeature(…)` | 36.7 kB    |
| International calendar     | `createTemporalDateEngine()`  | `monthViewFeature` (+ `yearViewFeature`)                                                                                          | 34.7 kB    |
| Custom engine, no polyfill | your own `DateEngine`         | `monthViewFeature`                                                                                                                | 10.3 kB    |

## Tree-shaking

`@day-kit/core` is one ESM entry with `sideEffects: false`. Every feature is a separate export, and a
feature you do not import is not in your bundle. `pnpm verify:packages` checks this on every run: the
picker bundle contains none of the scheduler, other views or non-Gregorian calendar data. The engine is
chosen by import path:

- `@day-kit/core/temporal-gregorian`: `gregory` and `iso8601` only;
- `@day-kit/core/temporal`: all 16 calendar systems;
- your own `DateEngine`: no polyfill at all.

## Custom features and views

`defineFeature` uses the same contract as the built-in features. A feature can add options, state slices,
API methods, views and dependencies. The context gives it the date engine, the anchor, memoization,
formatting, selection helpers and `getFeatureApi(otherFeature)`.

A custom view, type-checked and tested in [examples/](../examples/):

<!-- example: examples/custom-view/src/agenda-feature.ts -->

```ts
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
```

Installed next to `monthViewFeature`, it makes `getView()` return `'month' | 'agenda'`, accepts the
`agendaDays` option and navigates by `agendaDays` with `next()` and `previous()`. The playground has a
fuller agenda that lists events through `context.getFeatureApi(events)`
(`apps/playground/src/utils/agenda-feature.ts`).
