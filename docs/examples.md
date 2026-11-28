# Examples

The runnable examples live in [examples/](../examples/): standalone Vite apps for a date picker, a range
picker, a month and year picker, international calendars, a week scheduler with and without drag and
drop, controlled state, a custom view and a vanilla (no framework) picker. Each one is deployed at
`https://lorof.github.io/day-kit/examples/<name>/`.

This page shows the larger ones. The code blocks are the example files themselves: `pnpm docs:sync`
copies them, and a test fails when they drift.

## Week scheduler

Events are your own objects. The calendar normalizes them, splits them into day segments, lays them out
in columns and lanes, and reports edits as proposals: here a click on an empty slot proposes a new event
and a click on an event moves it a day later.

<!-- example: examples/scheduler/src/week-scheduler.tsx -->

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
  readonly timeZone: string
  readonly onEventChange: (change: EventChangeProposal<Appointment>) => void
  readonly onEventCreate: (draft: EventCreateProposal) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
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
  // Localized weekday names from the model, never parsed out of a formatted date.
  const weekdays = calendar.getWeekdays()
  const columns = { gridTemplateColumns: `repeat(${week.days.length}, minmax(0, 1fr))` }

  return (
    <div className="scheduler">
      <div className="toolbar">
        <h2>{week.label}</h2>
        <button type="button" onClick={calendar.today}>
          Today
        </button>
        <button type="button" aria-label="Previous week" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next week" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div className="row" style={columns}>
        {week.days.map((day) => (
          <div key={day.id} className="day-header" data-today={day.isToday || undefined}>
            {weekdays.find((weekday) => weekday.weekday === day.fields.dayOfWeek)?.shortLabel}{' '}
            {day.label}
          </div>
        ))}
      </div>
      <div className="row all-day" style={columns}>
        {allDay.placements
          .filter((placement) => !placement.isHidden)
          .map((placement) => (
            <div
              key={placement.segment.id}
              className="event"
              style={{
                gridColumn: `${placement.startColumn + 1} / span ${placement.columnSpan}`,
                gridRow: placement.lane + 1,
              }}
            >
              {placement.segment.event.original.title}
            </div>
          ))}
      </div>
      <div className="row" style={columns}>
        {calendar.getTimeGrid().columns.map((column) => (
          <div
            key={column.id}
            className="column"
            style={{ height: column.durationMinutes * pxPerMinute }}
          >
            {column.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                className="slot"
                aria-label={`New event at ${slot.label}`}
                style={{
                  top: slot.offsetMinutes * pxPerMinute,
                  height: slot.durationMinutes * pxPerMinute,
                }}
                onClick={() => calendar.createEvent({ start: slot.start, end: slot.end })}
              />
            ))}
            {calendar.getTimedEventLayout(column).map((item) => (
              <button
                key={item.segment.id}
                type="button"
                className="event timed"
                style={{
                  top: item.startOffsetMinutes * pxPerMinute,
                  height: item.durationMinutes * pxPerMinute,
                  left: `${(item.column / item.columnCount) * 100}%`,
                  width: `${(item.columnSpan / item.columnCount) * 100}%`,
                }}
                // No drag and drop here: a click moves the event one day later.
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
([public-api.md](public-api.md#interaction-sessions-framework-agnostic-gestures)). The
[scheduler-dnd](../examples/scheduler-dnd/) example wires them to dnd-kit in about a hundred lines.

## Controlled state

The app owns `date` and `view` in React state; the calendar proposes every change through
`onStateChange`. Slices can also be controlled one at a time (for example only `selection`).

<!-- example: examples/controlled/src/controlled-calendar.tsx -->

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
      <div className="toolbar">
        <h2>{title}</h2>
        <button type="button" onClick={calendar.previous}>
          Previous
        </button>
        <button type="button" onClick={calendar.next}>
          Next
        </button>
      </div>
      <div className="toolbar">
        {/* The app changes the state directly; the calendar follows. */}
        <button
          type="button"
          onClick={() => {
            setState((current) => ({
              ...current,
              view: current.view === 'month' ? 'week' : 'month',
            }))
          }}
        >
          Toggle view
        </button>
        <button
          type="button"
          onClick={() => {
            setState((current) => ({ ...current, date: new Date('2025-01-01T00:00:00Z') }))
          }}
        >
          Jump to 2025
        </button>
      </div>
      <pre aria-label="App state">{JSON.stringify(state, null, 2)}</pre>
    </div>
  )
}
```

## Without a framework

A range picker rendered with the DOM API and `calendar.subscribe`.

<!-- example: examples/vanilla/src/calendar.ts -->

```ts
import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

// Or createTemporalDateEngine() from '@day-kit/core/temporal' for all 16 calendar systems.
const dateEngine = createGregorianDateEngine()

/** A range picker with no framework: the models are plain data, rendered with the DOM API. */
export function mountRangePicker(root: HTMLElement, timeZone: string): () => void {
  const calendar = createCalendar({
    dateEngine,
    features: [monthViewFeature],
    locale: 'de-DE',
    timeZone,
    selectionMode: 'range',
  })

  function button(label: string, onClick: () => void): HTMLButtonElement {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = label
    element.addEventListener('click', onClick)
    return element
  }

  function render(): void {
    const month = calendar.getMonthModel()
    const toolbar = document.createElement('div')
    toolbar.className = 'toolbar'
    const title = document.createElement('h2')
    title.textContent = month.label
    toolbar.append(title, button('‹', calendar.previous), button('›', calendar.next))

    const weekdays = document.createElement('div')
    weekdays.className = 'weekdays'
    for (const weekday of month.weekdays) {
      const label = document.createElement('div')
      label.textContent = weekday.shortLabel
      weekdays.append(label)
    }

    const days = document.createElement('div')
    days.className = 'days'
    for (const day of month.weeks.flatMap((week) => week.days)) {
      const cell = button(day.label, day.select)
      cell.setAttribute('aria-label', day.fullLabel)
      if (day.isOutsideMonth) cell.dataset['outside'] = ''
      if (day.isToday) cell.dataset['today'] = ''
      if (day.isInRange) cell.dataset['inRange'] = ''
      if (day.isRangeStart || day.isRangeEnd) cell.dataset['rangeEdge'] = ''
      days.append(cell)
    }
    root.replaceChildren(toolbar, weekdays, days)
  }

  render()
  // Every state change (navigation, selection) notifies once.
  return calendar.subscribe(render)
}
```

## Custom view

See [features.md](features.md#custom-features-and-views).
