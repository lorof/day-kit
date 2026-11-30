# day-kit

[![npm](https://img.shields.io/npm/v/@day-kit/core)](https://www.npmjs.com/package/@day-kit/core)
[![CI](https://github.com/lorof/day-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/lorof/day-kit/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@day-kit/core)](LICENSE)

A headless calendar engine for TypeScript. One core powers date pickers, range pickers, month and year
overviews and week schedulers with events, in 16 calendar systems and any time zone. day-kit owns the
dates, state, navigation and layout math; your components own the markup, styles and interaction.

**[Open the playground →](https://lorof.github.io/day-kit/)**

![The day-kit playground: a week scheduler with timed and all-day events](docs/assets/playground-week.png)

## Features

**Views.** Day, week (or a workweek with `visibleWeekdays`), month (several months side by side, ISO or
locale week numbers, fixed six-week grids), month picker, year and a page of years. Add your own views
with the same contract the built-in ones use ([features.md](docs/features.md)).

**Date selection.** Single, multiple or range, by day, month or year. `minDate`/`maxDate`,
`isDateDisabled`, minimum and maximum range length, a limit on multiple selections, a policy for ranges
that cross disabled days, and a hover preview while a range is open.

**16 calendar systems.** `gregory`, `iso8601`, `buddhist`, `chinese`, `coptic`, `dangi`, `ethiopic`,
`ethioaa`, `hebrew`, `indian`, `islamic-civil`, `islamic-tbla`, `islamic-umalqura`, `japanese`, `persian`
and `roc`. Leap months (Hebrew Adar I, Chinese M06L), 13-month years and eras that change mid-year
(Japanese Reiwa) are handled by calendar arithmetic, never by Gregorian approximations. Show any of them
next to the primary calendar in every day cell with `secondaryCalendars`
([calendar-systems.md](docs/calendar-systems.md)).

**Localization.** Labels come from `Intl` in the configured locale and calendar. The first day of the
week, the weekend and week numbering follow the locale unless you override them, and RTL locales report
`direction: 'rtl'`.

**Time zones and DST.** Any IANA time zone, set explicitly and never read from the host. A day is a civil
day: 23- and 25-hour days, nonexistent and repeated hours and days skipped by a zone (Pacific/Apia, 2011)
are modelled exactly. Changing the zone keeps the selected civil day ([date-semantics.md](docs/date-semantics.md)).

**Events.** Your own objects, read through accessors and never mutated. Invalid events are excluded and
reported. Queries by day or range, segments split at day boundaries, all-day events as civil-day spans.

**Event layout.** Overlapping timed events get columns, and all-day and month-row events get lanes, with
a lane limit and the hidden events per day for a "+N more" popover. The limit can be fixed or measured
per row: the adapters' `useRowLaneLimit` fits as many events as the cell height allows, with no pixel
constants. Deterministic for any input order, and replaceable with your own algorithm.

**Time grids.** Slots of any length between `startTime` and `endTime`, aligned to the wall clock across
DST transitions, on the same minute axis as the event layout.

**Timeline.** A horizontal axis for Gantt charts and resource schedules: hour, day, week or month scales
in any calendar (months as wide as their days), positions in civil days, header bands for the primary
and secondary calendars, and bars in non-overlapping lanes per row.

**Interactions.** Move, resize, create and delete events, with snapping, built-in rules and your own
validation. Changes arrive as proposals in callbacks, so persistence stays yours. Drag-and-drop gestures
map to framework-agnostic sessions with a live preview: use any DnD library (the playground uses dnd-kit).

**State.** Uncontrolled, fully controlled or controlled per slice (`date`, `view`, `selection`, …), with
transactions and one notification per change. SSR-safe: no host time zone or clock is read implicitly.

**Types.** The calendar type is inferred from the features you install: `getView()`, `getViewModel()`,
options and callbacks are typed, and options of features you did not install are compile errors.

**Frameworks.** `useCalendar` and `useCalendarState` for React 19 (`@day-kit/react`) and Vue 3
(`@day-kit/vue`), and `createSvelteCalendar` and `fromCalendar` for Svelte 5 (`@day-kit/svelte`). Anything
else can use the core directly with `subscribe`. All packages share one
version: `@day-kit/vue@1.1.0` goes with `@day-kit/core@1.1.0`.

## Size

Views and features are tree-shaken: you ship only what you import. Measured as minified + gzip consumer
bundles ([performance.md](docs/performance.md)):

| Use case                                                 | Total   | Library code (without the polyfill) |
| -------------------------------------------------------- | ------- | ----------------------------------- |
| Date picker, Gregorian engine                            | 31.0 kB | 12.9 kB                             |
| Week scheduler (events, layout, interactions), Gregorian | 36.7 kB | 18.6 kB                             |
| Month view with all 16 calendar systems                  | 34.7 kB | 12.9 kB                             |
| Month view with your own date engine (no polyfill)       | 10.3 kB | 10.3 kB                             |

## Installation

```sh
npm install @day-kit/core @day-kit/react   # React
npm install @day-kit/core @day-kit/vue     # Vue
npm install @day-kit/core @day-kit/svelte  # Svelte
```

ESM only. Node 20.19 or later, or any bundler. The published types are verified with TypeScript 6.0 under
`moduleResolution` `bundler` and `node16`. Peer dependencies: React `^19.0.0` for `@day-kit/react`, Vue
`^3.5.0` for `@day-kit/vue`, Svelte `^5.7.0` for `@day-kit/svelte`.

## Quick start

1. Create a **date engine** once, at module scope. `@day-kit/core/temporal-gregorian` supports
   `gregory` and `iso8601` and is the smallest. `@day-kit/core/temporal` supports all 16 calendar systems.
2. List the **features** you need (at least one view), also at module scope.
3. Call `useCalendar` (React or Vue), `createSvelteCalendar` (Svelte) or `createCalendar` (anything else)
   and render the models.

### Date picker

<!-- example: examples/date-picker/src/date-picker.tsx -->

```tsx
import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

// Module scope: the engine and the feature list must be stable.
const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

export function DatePicker(props: {
  readonly timeZone: string
  readonly onChange: (date: Date | null) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    selectionMode: 'single',
    onSelectionChange: props.onChange,
  })
  const month = calendar.getMonthModel()

  return (
    <div>
      <div className="toolbar">
        <h2>{month.label}</h2>
        <button type="button" aria-label="Previous month" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next month" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div className="weekdays">
        {month.weekdays.map((weekday) => (
          <div key={weekday.weekday}>{weekday.shortLabel}</div>
        ))}
      </div>
      <div className="days">
        {month.weeks.flatMap((week) =>
          week.days.map((day) => (
            <button
              key={day.id}
              type="button"
              disabled={day.isDisabled}
              aria-label={day.fullLabel}
              aria-pressed={day.isSelected}
              data-today={day.isToday || undefined}
              data-outside={day.isOutsideMonth || undefined}
              onClick={day.select}
            >
              {day.label}
            </button>
          )),
        )}
      </div>
    </div>
  )
}
```

### International calendar

The calendar system, locale and time zone are options; everything else follows. This one runs without
React:

<!-- example: examples/international/src/year-overview.ts -->

```ts
import { createCalendar, monthViewFeature, yearViewFeature } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'

// The full engine ships all 16 calendar systems.
const dateEngine = createTemporalDateEngine()

/** The Hebrew year that contains `date`, with its months in order (13 in a leap year). */
export function hebrewYearOverview(date: Date): { title: string; months: string[] } {
  const calendar = createCalendar({
    dateEngine,
    features: [monthViewFeature, yearViewFeature],
    calendarSystem: 'hebrew',
    locale: 'he-IL',
    timeZone: 'Asia/Jerusalem',
    initialState: { date, view: 'year' },
  })
  const { year, months } = calendar.getYearModel()
  return { title: year.label, months: months.map((month) => month.monthLabel) }
}
```

## shadcn/ui

An event calendar for shadcn/ui (month, week and day views, drag and drop) is available from the
`@day-kit` registry. It installs as markup you own; the calendar logic stays in the `@day-kit/*`
packages. It works with Radix, Base UI and React Aria, with any shadcn style, and right-to-left.
**[Live demo →](https://lorof.github.io/day-kit/registry/)**

Install it straight from this repository (a [GitHub registry](https://ui.shadcn.com/docs/registry/github)):

```sh
npx shadcn@latest add lorof/day-kit/event-calendar
```

Append `#<tag or commit>` to pin a version. The same component is also served as JSON: add
`"@day-kit": "https://lorof.github.io/day-kit/r/{name}.json"` to `registries` in your `components.json`
and run `npx shadcn@latest add @day-kit/event-calendar`.

## Examples

Small standalone apps, one use case each. All are built and tested in CI and deployed next to the
playground ([examples/](examples/)):

| Example                                                      | What it shows                                                                                                                                            | Live                                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [Date picker](examples/date-picker/)                         | A classic single-date picker: one month, previous/next, click to select.                                                                                 | [open](https://lorof.github.io/day-kit/examples/date-picker/)        |
| [Range picker](examples/range-picker/)                       | Two months side by side, range selection with bounds, disabled weekends and a hover preview.                                                             | [open](https://lorof.github.io/day-kit/examples/range-picker/)       |
| [Month and year picker](examples/month-year-picker/)         | Pick a month, or jump through a page of years first.                                                                                                     | [open](https://lorof.github.io/day-kit/examples/month-year-picker/)  |
| [Infinite months](examples/infinite-months/)                 | A virtualized, infinitely scrolling month list (TanStack Virtual) for booking-style range selection.                                                     | [open](https://lorof.github.io/day-kit/examples/infinite-months/)    |
| [International calendar](examples/international/)            | Hebrew, Islamic, Persian, Japanese or Gregorian, with the matching locale and RTL.                                                                       | [open](https://lorof.github.io/day-kit/examples/international/)      |
| [Week scheduler](examples/scheduler/)                        | Events in a week time grid with layout; clicks create and move events. No drag and drop.                                                                 | [open](https://lorof.github.io/day-kit/examples/scheduler/)          |
| [Week scheduler with drag and drop](examples/scheduler-dnd/) | Move and resize events with dnd-kit, driven by interaction sessions with a live snapped preview.                                                         | [open](https://lorof.github.io/day-kit/examples/scheduler-dnd/)      |
| [Virtual agenda](examples/virtual-agenda/)                   | 10,000 events in a virtualized agenda list (TanStack Virtual): normalized and sorted by the library, rendered only where visible.                        | [open](https://lorof.github.io/day-kit/examples/virtual-agenda/)     |
| [Gantt chart](examples/gantt/)                               | A Gantt chart with @day-kit/gantt: phases that collapse, dependency arrows, the critical path, and successors pushed later as you drag (no DnD library). | [open](https://lorof.github.io/day-kit/examples/gantt/)              |
| [Resource schedule](examples/resource-schedule/)             | Rooms by the hour: a timeline on the hour scale with several bookings per row in non-overlapping lanes, and a "now" line.                                | [open](https://lorof.github.io/day-kit/examples/resource-schedule/)  |
| [Controlled state](examples/controlled/)                     | The app owns date and view in React state; the calendar proposes every change.                                                                           | [open](https://lorof.github.io/day-kit/examples/controlled/)         |
| [Custom view](examples/custom-view/)                         | A three-day agenda view written with defineFeature, next to the built-in month view.                                                                     | [open](https://lorof.github.io/day-kit/examples/custom-view/)        |
| [Vanilla (no framework)](examples/vanilla/)                  | Core only: a range picker rendered with plain DOM and calendar.subscribe.                                                                                | [open](https://lorof.github.io/day-kit/examples/vanilla/)            |
| [Date picker (Vue)](examples/vue-date-picker/)               | The classic date picker in Vue: a single-file component with useCalendar.                                                                                | [open](https://lorof.github.io/day-kit/examples/vue-date-picker/)    |
| [Month with events (Vue)](examples/vue-month-events/)        | A month that fills the window in Vue: as many events per day as fit the cell, the rest under "+N more" (useRowLaneLimit, no pixel constants).            | [open](https://lorof.github.io/day-kit/examples/vue-month-events/)   |
| [Date picker (Svelte)](examples/svelte-date-picker/)         | The classic date picker in Svelte 5: a component with createSvelteCalendar and runes.                                                                    | [open](https://lorof.github.io/day-kit/examples/svelte-date-picker/) |

Every code block in this README and in [docs/](docs/) is a file from these examples, and a test fails when
they drift apart.

## Design principles

- **Headless.** Models are plain data (`MonthModel`, `DayCell`, `TimeGridColumn`, …). No DOM, CSS or
  framework in core.
- **Correct dates.** Calendar arithmetic comes from Temporal (through `temporal-polyfill`).
- **Native `Date` in, native `Date` out.** Temporal types never appear in the public API, so a future
  switch to native Temporal changes nothing for you.
- **Explicit configuration.** Time zone, locale, calendar system and clock are options, so server and
  client render the same output.
- **Accessibility is yours.** The models provide labels, flags and direction; roles, keyboard navigation
  and focus belong to your components ([accessibility.md](docs/accessibility.md)).

Why things are built the way they are: [design-decisions.md](docs/design-decisions.md).

## Packages

| Package                | Contents                                                                    |
| ---------------------- | --------------------------------------------------------------------------- |
| `@day-kit/core`        | `createCalendar`, views, selection, events, time grid, layout, interactions |
| `@day-kit/react`       | `useCalendar` and `useCalendarState` for React 19                           |
| `@day-kit/vue`         | `useCalendar` and `useCalendarState` for Vue 3                              |
| `@day-kit/svelte`      | `createSvelteCalendar` and `fromCalendar` for Svelte 5                      |
| `@day-kit/gantt`       | `ganttFeature`: task trees, dependencies, critical path, cascade, arrows    |
| `@day-kit/date-engine` | Internal date-engine contracts, installed with core. Not for direct use.    |

## Documentation

| Topic                                                                                    | Where                                                |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Every option, method and model                                                           | [docs/public-api.md](docs/public-api.md)             |
| More examples (scheduler, controlled state)                                              | [docs/examples.md](docs/examples.md)                 |
| Features, presets, tree-shaking, custom features and views                               | [docs/features.md](docs/features.md)                 |
| Native `Date`, civil days, intervals, time zones and DST, week numbering, all-day events | [docs/date-semantics.md](docs/date-semantics.md)     |
| Calendar systems                                                                         | [docs/calendar-systems.md](docs/calendar-systems.md) |
| Layers and boundaries                                                                    | [docs/architecture.md](docs/architecture.md)         |
| Why it is built this way                                                                 | [docs/design-decisions.md](docs/design-decisions.md) |
| The date engine and the native Temporal migration                                        | [docs/date-engine.md](docs/date-engine.md)           |
| Accessibility responsibilities                                                           | [docs/accessibility.md](docs/accessibility.md)       |
| Bundle sizes and performance                                                             | [docs/performance.md](docs/performance.md)           |
| Known limitations                                                                        | [docs/limitations.md](docs/limitations.md)           |

## Playground

Online: **https://lorof.github.io/day-kit/**. Every view, all 16 calendar systems, time zones with DST
edge cases, selection modes, events with drag and drop, controlled state and a devtools panel with the
live state and models. To run it locally:

```sh
pnpm install
pnpm dev
```

## Development

| Command                | What it does                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| `pnpm check`           | format check, lint, typecheck, build and every test                  |
| `pnpm verify:packages` | packs the packages and checks them as a consumer (types, SSR, sizes) |
| `pnpm changeset`       | records a change for the next release                                |
| `pnpm docs:sync`       | copies the tested examples into the docs                             |

## License

MIT
