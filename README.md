# day-kit

A headless, framework-agnostic calendar engine for TypeScript. One core powers date pickers, range
pickers, month and year overviews and week schedulers with events in 16 calendar systems. The core owns
dates, state, navigation and layout math. Your components own the markup, styles and interaction.

## Why

Most calendar components ship UI and quietly assume the Gregorian calendar, the host time zone and
24-hour days. This library takes the opposite approach:

- **Headless.** Models are plain data (`MonthModel`, `DayCell`, `TimeGridColumn` and so on). There is no
  DOM, CSS or framework in core.
- **Correct dates.** Calendar arithmetic comes from Temporal (through `temporal-polyfill`), so Hebrew
  leap months, Japanese eras, 23- and 25-hour days and repeated DST hours work everywhere.
- **Native `Date` in, native `Date` out.** Temporal types never appear in the public API, so a future
  switch to native Temporal changes nothing for you.
- **Pay for what you use.** Views and event features are opt-in and tree-shaken. A date picker does not
  ship the scheduler.
- **Your data stays yours.** Events are read through accessors and never mutated. Edits arrive as
  proposals, and you decide what to persist.

## Principles

- The time zone, locale and calendar system are explicit options. Core never reads the host time zone or
  locale, so server and client render the same output.
- A day is a civil day in the configured zone, not 24 hours ([date-semantics.md](docs/date-semantics.md)).
- State can be uncontrolled, fully controlled or controlled per slice.
- Features declare their options, state and API, and TypeScript infers the calendar type from them.
- Accessibility (roles, labels, keyboard navigation, focus) is the consumer's responsibility. The models
  provide the data you need for it ([accessibility.md](docs/accessibility.md)).

## Packages

| Package                | Contents                                                                               |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `@day-kit/core`        | `createCalendar`, views, selection, events, time grid, layout, interactions            |
| `@day-kit/react`       | `useCalendar` and `useCalendarState` for React 19                                      |
| `@day-kit/date-engine` | Internal date-engine contracts, installed as a dependency of core. Not for direct use. |

## Installation

```sh
pnpm add @day-kit/core @day-kit/react
```

ESM only. Requires Node 20.19 or later, or any bundler. The published types are verified with TypeScript 6.0 under
`moduleResolution` `bundler` and `node16`. React is a peer dependency (`^19.0.0`).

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

This picker costs 30.0 kB gzip in total, of which 11.9 kB is library code and the rest is the Gregorian
polyfill ([performance.md](docs/performance.md)).

### Event calendar

Events are your own objects. The calendar normalizes them, splits them into day segments, lays them out
in lanes and columns, and reports edits as proposals.

<!-- example: examples/src/event-calendar.tsx -->

```tsx
import {
  eventInteractionsFeature,
  eventLayoutFeature,
  eventsFeature,
  timeGridFeature,
  weekViewFeature,
  type EventChangeProposal,
  type EventCreateProposal,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

/** Your own data shape: the calendar reads it through accessors and never mutates it. */
export interface Appointment {
  readonly id: string
  readonly title: string
  readonly startsAt: Date
  readonly endsAt: Date
  readonly allDay: boolean
}

const dateEngine = createTemporalDateEngine()
const appointments = eventsFeature<Appointment>()
const features = [
  weekViewFeature,
  timeGridFeature,
  appointments,
  eventLayoutFeature(appointments),
  eventInteractionsFeature(appointments),
] as const

const pxPerMinute = 1

export function WeekScheduler(props: {
  readonly events: readonly Appointment[]
  readonly onEventChange: (change: EventChangeProposal<Appointment>) => void
  readonly onEventCreate: (draft: EventCreateProposal) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: 'Asia/Tashkent',
    initialState: { view: 'week' },
    events: props.events,
    getEventId: (event) => event.id,
    getEventStart: (event) => event.startsAt,
    getEventEnd: (event) => event.endsAt,
    getEventAllDay: (event) => event.allDay,
    slotDurationMinutes: 30,
    startTime: '08:00',
    endTime: '18:00',
    onEventChange: props.onEventChange,
    onEventCreate: props.onEventCreate,
  })
  const week = calendar.getWeekModel()
  const allDay = calendar.getRowEventLayout({ days: week.days, include: 'all-day' })

  return (
    <div>
      <h2>{week.label}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${week.days.length}, 1fr)` }}>
        {allDay.placements
          .filter((placement) => !placement.isHidden)
          .map((placement) => (
            <div
              key={placement.segment.id}
              style={{
                gridColumn: `${placement.startColumn + 1} / span ${placement.columnSpan}`,
                gridRow: placement.lane + 1,
              }}
            >
              {placement.segment.event.original.title}
            </div>
          ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${week.days.length}, 1fr)` }}>
        {calendar.getTimeGrid().columns.map((column) => (
          <div
            key={column.id}
            style={{ position: 'relative', height: column.durationMinutes * pxPerMinute }}
          >
            {column.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                aria-label={`New event at ${slot.label}`}
                style={{
                  position: 'absolute',
                  top: slot.offsetMinutes * pxPerMinute,
                  height: slot.durationMinutes * pxPerMinute,
                  width: '100%',
                }}
                onClick={() => calendar.createEvent({ start: slot.start, end: slot.end })}
              />
            ))}
            {calendar.getTimedEventLayout(column).map((item) => (
              <button
                key={item.segment.id}
                type="button"
                style={{
                  position: 'absolute',
                  top: item.startOffsetMinutes * pxPerMinute,
                  height: item.durationMinutes * pxPerMinute,
                  left: `${(item.column / item.columnCount) * 100}%`,
                  width: `${(item.columnSpan / item.columnCount) * 100}%`,
                }}
                // A real app would drag here (see beginEventMove); a click moves it by a day.
                onClick={() => calendar.moveEventBy(item.segment.event.id, { days: 1 })}
              >
                {item.segment.event.original.title}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
```

For drag and drop, use interaction sessions (`beginEventMove`, `beginEventResize`, `beginEventCreate`).
They handle snapping, DST and validation, and publish a live preview. The playground wires them to
dnd-kit. See [public-api.md](docs/public-api.md#interaction-sessions-framework-agnostic-gestures).

### International calendar

The calendar system, locale and time zone are options, and everything else follows. This example works
without React:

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

### Controlled state

<!-- example: examples/src/controlled.tsx -->

```tsx
import { monthViewFeature, weekViewFeature, type CalendarCoreState } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import { useState, type ReactNode } from 'react'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature, weekViewFeature] as const

type View = 'month' | 'week'

/** The app owns `date` and `view`; the calendar proposes changes through `onStateChange`. */
export function ControlledCalendar(props: { readonly initialDate: Date }): ReactNode {
  const [state, setState] = useState<CalendarCoreState<View>>({
    date: props.initialDate,
    view: 'month',
  })
  const calendar = useCalendar({
    dateEngine,
    features,
    timeZone: 'UTC',
    state,
    onStateChange: (next) => {
      setState({ date: next.date, view: next.view })
    },
  })

  // `getViewModel()` is a union of the installed views' models, discriminated by `view`.
  const model = calendar.getViewModel()
  const title = model.view === 'week' ? model.week.label : calendar.getMonthModel().label

  return (
    <div>
      <h2>{title}</h2>
      <button type="button" onClick={calendar.next}>
        Next
      </button>
      <button
        type="button"
        onClick={() => {
          setState((current) => ({ ...current, view: current.view === 'month' ? 'week' : 'month' }))
        }}
      >
        Toggle view
      </button>
    </div>
  )
}
```

These examples are type-checked and tested in [examples/](examples/). A test fails when this README
drifts from them.

## Documentation

| Topic                                                                                    | Where                                                |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Every option, method and model                                                           | [docs/public-api.md](docs/public-api.md)             |
| Features, presets, tree-shaking, custom features and views                               | [docs/features.md](docs/features.md)                 |
| Layers, boundaries, state management                                                     | [docs/architecture.md](docs/architecture.md)         |
| Native `Date`, civil days, intervals, time zones and DST, week numbering, all-day events | [docs/date-semantics.md](docs/date-semantics.md)     |
| Calendar systems                                                                         | [docs/calendar-systems.md](docs/calendar-systems.md) |
| The date engine and the native Temporal migration                                        | [docs/date-engine.md](docs/date-engine.md)           |
| Accessibility responsibilities                                                           | [docs/accessibility.md](docs/accessibility.md)       |
| Bundle sizes and performance                                                             | [docs/performance.md](docs/performance.md)           |
| Known limitations                                                                        | [docs/limitations.md](docs/limitations.md)           |
| Why it is built this way                                                                 | [docs/design-decisions.md](docs/design-decisions.md) |

## Playground

Try it online: **https://lorof.github.io/day-kit/**. To run it locally:

```sh
pnpm install
pnpm dev
```

`pnpm dev` builds the packages in watch mode and starts the playground at http://localhost:5173. The
playground has every view, all 16 calendar systems, time zones (including DST edge cases), selection
modes, events with drag and drop, controlled state and a devtools panel that shows the live state and
models.

## Development

| Command                | What it does                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| `pnpm check`           | format check, lint, typecheck, build and every test                  |
| `pnpm verify:packages` | packs the packages and checks them as a consumer (types, SSR, sizes) |
| `pnpm changeset`       | records a change for the next release                                |

## License

MIT
