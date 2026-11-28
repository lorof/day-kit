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
(Japanese Reiwa) are handled by calendar arithmetic, never by Gregorian approximations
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
a configurable lane limit and the hidden events per day for a "+N more" popover. Deterministic for any
input order, and replaceable with your own algorithm.

**Time grids.** Slots of any length between `startTime` and `endTime`, aligned to the wall clock across
DST transitions, on the same minute axis as the event layout.

**Interactions.** Move, resize, create and delete events, with snapping, built-in rules and your own
validation. Changes arrive as proposals in callbacks, so persistence stays yours. Drag-and-drop gestures
map to framework-agnostic sessions with a live preview: use any DnD library (the playground uses dnd-kit).

**State.** Uncontrolled, fully controlled or controlled per slice (`date`, `view`, `selection`, …), with
transactions and one notification per change. SSR-safe: no host time zone or clock is read implicitly.

**Types.** The calendar type is inferred from the features you install: `getView()`, `getViewModel()`,
options and callbacks are typed, and options of features you did not install are compile errors.

**React.** `useCalendar` and `useCalendarState` for React 19. Other frameworks can use the core directly
with `subscribe`.

## Size

Views and features are tree-shaken: you ship only what you import. Measured as minified + gzip consumer
bundles ([performance.md](docs/performance.md)):

| Use case                                                 | Total   | Library code (without the polyfill) |
| -------------------------------------------------------- | ------- | ----------------------------------- |
| Date picker, Gregorian engine                            | 30.0 kB | 11.9 kB                             |
| Week scheduler (events, layout, interactions), Gregorian | 35.8 kB | 17.8 kB                             |
| Month view with all 16 calendar systems                  | 33.7 kB | 11.9 kB                             |
| Month view with your own date engine (no polyfill)       | 9.4 kB  | 9.4 kB                              |

## Installation

```sh
npm install @day-kit/core @day-kit/react
```

ESM only. Node 20.19 or later, or any bundler. The published types are verified with TypeScript 6.0 under
`moduleResolution` `bundler` and `node16`. React is a peer dependency (`^19.0.0`) of `@day-kit/react`.

## Quick start

1. Create a **date engine** once, at module scope. `@day-kit/core/temporal-gregorian` supports
   `gregory` and `iso8601` and is the smallest. `@day-kit/core/temporal` supports all 16 calendar systems.
2. List the **features** you need (at least one view), also at module scope.
3. Call `useCalendar` (React) or `createCalendar` (anything else) and render the models.

### Date picker

<!-- example: examples/src/date-picker.tsx -->

```tsx
import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

// Module scope: the engine and the feature list must be stable.
const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

export function DatePicker(props: { readonly onChange: (date: Date | null) => void }): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: 'America/New_York',
    selectionMode: 'single',
    onSelectionChange: props.onChange,
  })
  const month = calendar.getMonthModel()

  return (
    <div>
      <header>
        <button type="button" onClick={calendar.previous}>
          Previous
        </button>
        <h2>{month.label}</h2>
        <button type="button" onClick={calendar.next}>
          Next
        </button>
      </header>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {month.weekdays.map((weekday) => (
          <div key={weekday.weekday}>{weekday.shortLabel}</div>
        ))}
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

<!-- example: examples/src/international.ts -->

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

**More examples:** a week scheduler with events and a fully controlled calendar are in
[docs/examples.md](docs/examples.md), and a custom view in [features.md](docs/features.md#custom-features-and-views).
Every example in the docs is type-checked and tested in [examples/](examples/), and a test fails when the
docs drift from the code.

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
