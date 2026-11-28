# Examples

Every example on this page is type-checked, linted and tested in [examples/](../examples/). A test fails
when this page drifts from the code; `pnpm docs:sync` copies the files in.

## Week scheduler

Events are your own objects. The calendar normalizes them, splits them into day segments, lays them out
in columns and lanes, and reports edits as proposals: here a click on an empty slot proposes a new event
and a click on an event moves it a day later.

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
Your code turns the pointer position into an instant or a day; the session handles snapping, DST and
validation, and publishes a live preview
([public-api.md](public-api.md#interaction-sessions-framework-agnostic-gestures)). The playground wires
them to dnd-kit (`apps/playground/src/hooks/use-calendar-dnd.ts`).

## Controlled state

The app owns `date` and `view` in React state; the calendar proposes every change through
`onStateChange`. Slices can also be controlled one at a time (for example only `selection`).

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

## Core without a framework

<!-- example: examples/src/core-quick-start.ts -->

```ts
import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

// Or createTemporalDateEngine() from '@day-kit/core/temporal' for all 16 calendar systems.
const dateEngine = createGregorianDateEngine()

export const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature],
  locale: 'de-DE',
  timeZone: 'Europe/Berlin',
  selectionMode: 'range',
})

/** Plain data: weeks of day cells with labels, flags and `select()`. */
export function render(): string[][] {
  return calendar
    .getMonthModel()
    .weeks.map((week) => week.days.map((day) => (day.isInRange ? `[${day.label}]` : day.label)))
}

// Any UI layer: re-render on changes.
export const unsubscribe = calendar.subscribe(() => {
  render()
})
```

## Custom view

See [features.md](features.md#custom-features-and-views).
