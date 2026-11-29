# Public API

> Status: covers the **implemented** API. Behaviour semantics are in
> [date-semantics.md](date-semantics.md), feature composition in [features.md](features.md), decisions in
> [design-decisions.md](design-decisions.md). The tested, runnable examples are in [examples/](../examples/).

## Creating a calendar

```ts
import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'

// Create the engine once (module scope).
const dateEngine = createTemporalDateEngine()

const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature],
  calendarSystem: 'hebrew',
  locale: 'he-IL',
  timeZone: 'Asia/Jerusalem',
  initialState: { date: new Date() },
})

const month = calendar.getMonthModel()
```

### Entrypoints

| Import                             | Contents                                                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| `@day-kit/core`                    | `createCalendar`, `defineFeature`, `monthViewFeature`, `systemClock`, types, errors |
| `@day-kit/core/temporal`           | `createTemporalDateEngine()`: all 16 calendar systems                               |
| `@day-kit/core/temporal-gregorian` | `createGregorianDateEngine()`: `iso8601` and `gregory` only, smaller                |

### Design notes

- **`dateEngine` is required.** It is the only way to keep the polyfill excludable at build time (see [explicit engine](design-decisions.md#explicit-engine)).
- **`features` is required.** A calendar needs at least one view feature.
- **The event type comes from a feature factory** (`eventsFeature<Appointment>()`), not from
  `createCalendar<Appointment>()`. TypeScript has no partial type-argument inference, so the explicit form would disable feature inference (see [feature composition](design-decisions.md#feature-composition)).

## Core options

| Option                                                      | Default                         | Notes                                                                                                             |
| ----------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `dateEngine`                                                | required                        | Keep it stable. Replacing it with an engine of another kind throws.                                               |
| `features`                                                  | required                        | Fixed for the calendar's lifetime (compared element by element).                                                  |
| `calendarSystem`                                            | `'gregory'`                     | An id, or `{ calendarSystem, dayAdjustment }`. Unsupported values throw `CalendarSystemNotSupportedError`.        |
| `locale`                                                    | `'en-US'`                       | Core never reads the host locale.                                                                                 |
| `timeZone`                                                  | `'UTC'`                         | IANA identifier. Core never reads the host time zone.                                                             |
| `clock`                                                     | `systemClock`                   | `{ now(): Date }`. Inject a fixed clock for tests and SSR.                                                        |
| `weekStartsOn`                                              | locale week info, else `1`      | 0 = Sunday … 6 = Saturday.                                                                                        |
| `weekendDays`                                               | locale week info, else `[6, 0]` |                                                                                                                   |
| `minimalDaysInFirstWeek`                                    | locale week info, else `1`      | Used by locale week numbering.                                                                                    |
| `minDate` / `maxDate`                                       | none                            | Inclusive civil days; constrain navigation and disable cells.                                                     |
| `initialState` / `state`                                    |                                 | Uncontrolled initial values and controlled slices (see [state management](design-decisions.md#state-management)). |
| `onStateChange(state, change)`                              |                                 | Called once per transaction with the proposed state.                                                              |
| `onDateChange(date, change)` / `onViewChange(view, change)` |                                 | Per-slice callbacks, fired before `onStateChange`.                                                                |
| `onVisibleRangeChange(range)`                               |                                 | Fired after a state or options change when the range changed. It does not fire at creation.                       |

`change` is `{ changed: string[], reason }`. `reason` is one of `'navigate'`, `'go-to-date'`, `'today'`,
`'set-view'`, `'set-state'`, `'reset'` or `'time-zone-change'`, or a feature-defined reason.

## Instance methods

All methods are plain functions, safe to destructure. The instance identity is stable.

| Group        | Methods                                                                                                                                                    |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| options      | `getOptions()`, `setOptions(updater, { notify? })`, `commitOptions()`                                                                                      |
| state        | `getState()`, `setState(updater)`, `resetState()`, `subscribe(listener)`, `subscribe(selector, listener, isEqual?)`, `batch(fn)`                           |
| navigation   | `getDate()`, `goToDate(date)`, `today()`, `next()`, `previous()`, `canNavigateNext()`, `canNavigatePrevious()`, `getView()`, `setView(view)`, `getViews()` |
| models       | `getVisibleRange()`, `getViewModel()`, feature models such as `getMonthModel()`                                                                            |
| localization | `getLocalization()`, `getWeekdays()`, `getToday()`, `getDateFields(date)`, `formatDate(date, format)`, `formatDateTime(date, format)`                      |
| capabilities | `getSupportedCalendarSystems()`, `isCalendarSystemSupported(id)`, `getFeatureNames()`                                                                      |
| lifecycle    | `refresh()` (re-reads the clock and notifies), `destroy()` (removes subscribers)                                                                           |

### State and ownership

- `getState()` returns a frozen snapshot that is stable until a change.
- Returned `Date`s are read-only snapshots. Mutating one cannot affect the calendar (see [native Date ownership](design-decisions.md#native-date-ownership)).
- The calendar never mutates Dates you pass in.
- Controlled slices (`state.date`, `state.view`) always win. When a slice stops being controlled, the calendar continues from its last controlled value. To navigate in the same tick as releasing control, release it first (`setOptions((o) => ({ ...o, state: undefined }))`). Updates to them are _proposals_: callbacks fire, internal state does not change.
- `setOptions(…, { notify: false })` swaps options without notifications or option-driven transitions
  (used by framework adapters during render). `commitOptions()` then runs them, for example the civil-day-preserving date update after a time-zone change.

### Navigation

- `next()`/`previous()` step by the active view (the month view: `monthStep`, default 1). Calendar arithmetic is used, so Hebrew Adar I, Adar II and other leap months are visited in order.
- The intended day of month is kept: Jan 31 → Feb 29 → Mar 31. It resets when the date is set directly.
- With `minDate`/`maxDate`, stepping to a period outside the bounds does nothing, and the anchor is clamped into the bounds.
- `today()` uses the injected clock.

### Visible range

`getVisibleRange()` returns three half-open ranges of start-of-day Dates:

- `period`: the primary period (the month);
- `rendered`: all generated cells (the grid, unless `showOutsideDays: false`);
- `fetch`: the range to load events for; it currently equals `rendered`.

### Labels and formatting

Labels come at three levels. You never need a table of formats per locale:

1. **Ready-made labels in the models.** `label`, `fullLabel`, `monthLabel` and the weekday headers'
   `shortLabel`/`longLabel` are already formatted for the configured locale, calendar system and time zone.
2. **Your own format through `Intl`.** `formatDate(date, options)` (a civil day) and
   `formatDateTime(date, options)` (an instant) take standard `Intl.DateTimeFormat` options. The calendar
   system, locale and time zone are applied for you, and formatters are cached:
   `calendar.formatDate(day.date, { weekday: 'long', day: 'numeric' })`.
3. **Raw fields for anything else.** Every cell has `fields` (`CalendarDateFields`), and
   `getDateFields(date)` returns them for any `Date`. They include `year`, `month`, `monthCode`, `day`,
   `dayOfWeek`, `era`, `eraYear`, `inLeapYear` and `monthsInYear`. For example, `day.fields.day` is the day
   number without the "日" that `ja-JP` adds to `day.label`.

### Secondary calendars

Show the same day in other calendar systems next to the primary one, like the "alternate calendar" of
Google and Apple Calendar: the Gregorian "15" with the Hebrew or Hijri date below it.

```ts
createCalendar({
  dateEngine,
  features: [monthViewFeature],
  calendarSystem: 'gregory',
  locale: 'en-US',
  secondaryCalendars: [
    'hebrew', // labels in `locale`
    { calendarSystem: 'chinese', locale: 'zh-CN' }, // its own locale
    { calendarSystem: 'islamic-umalqura', locale: 'ar-SA', dayAdjustment: -1 },
  ],
})
```

- Every day cell gets `secondary`, one `SecondaryDay` per calendar in option order: `calendarSystem`,
  `fields`, `label` (day number), `monthLabel`, `fullLabel` and `isFirstDayOfMonth` (where calendars
  usually show the month name). Month models get `secondaryLabels`, the months each calendar spans
  ("Adar I – Adar II 5784").
- Any supported calendar system works; the engine must support it (`CalendarSystemNotSupportedError`
  otherwise). A calendar cannot be listed twice or repeat the primary one.
- `dayAdjustment` shifts that calendar's dates by whole days (see below).
- Display only: selection, navigation, bounds and events always use the primary calendar. An inline
  array with the same content does not recompute models.
- Labels come from `Intl`. Traditional names that `Intl` does not produce (such as Chinese lunar day
  names, 初一 to 三十) can be built from `fields`.

### Day adjustment

The primary calendar and every secondary calendar take the same shape: an id, or an id with
`dayAdjustment`. It shifts that calendar's dates by whole days, for example `-1` when a Hijri month began
a day later than calculated after moon sighting.

```ts
createCalendar({
  dateEngine,
  features: [monthViewFeature],
  calendarSystem: { calendarSystem: 'islamic-umalqura', dayAdjustment: -1 },
  secondaryCalendars: [{ calendarSystem: 'islamic-civil', dayAdjustment: -1 }],
})
```

- For the primary calendar, everything follows: months start a day later, grids, navigation, `today`,
  labels and `getDateFields`. Civil days do not move: a cell, a selection, an event or a time-grid
  column is still the same Date, on the same weekday.
- For a secondary calendar, only its date in `day.secondary` and `secondaryLabels` moves.
- `formatDate` applies it; `formatDateTime` formats an instant and does not.

#### Formatting with your own library

Every date in the models is a plain `Date`, so you can format it with dayjs, date-fns, Luxon or your own
code. Keep two things in mind:

- **Time zone.** `day.date` is the start of the civil day in the calendar's `timeZone`. Most libraries
  format in the browser's zone by default. If the two differ, a midnight in `Asia/Tokyo` shows as the
  previous day in Moscow. Format in the same zone (dayjs's `tz` plugin, `formatInTimeZone` from
  date-fns-tz, Luxon's `setZone`), or use `fields`, which do not depend on the browser's zone.
- **Calendar system.** dayjs and date-fns only know the Gregorian calendar. In a Hebrew or Islamic
  calendar they would print the Gregorian date of the cell. Use `fields` or `formatDate` for non-Gregorian
  calendars.

## Date selection (core)

Selection is part of core, so every view decorates cells with selection state (see [feature composition](design-decisions.md#feature-composition)).

```ts
const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature],
  selectionMode: 'range', // inferred: getSelection() is RangeSelection
  minRangeLength: 2,
  maxRangeLength: 14,
  isDateDisabled: (date, { fields }) => fields.dayOfWeek === 0,
  onSelectionChange: (range) => {}, // range: { start: Date; end: Date | null } | null
})
```

| Option                                                  | Default   | Notes                                                                                                                                                            |
| ------------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `selectionMode`                                         | `'none'`  | `'single'`, `'multiple'`, `'range'`. Changing it at runtime clears the selection (reason `'selection-mode-change'`).                                             |
| `selectionGranularity`                                  | `'day'`   | `'month'` or `'year'`: a value stands for the period that contains it.                                                                                           |
| `selectionRequired`                                     | `false`   | User actions cannot empty the selection.                                                                                                                         |
| `isDateDisabled(date, { fields, dayKey, granularity })` | none      | Receives the start of the civil day (or of the period for month/year granularity). Keep the reference stable.                                                    |
| `minRangeLength` / `maxRangeLength`                     | none      | Inclusive count of periods, using calendar arithmetic (never milliseconds).                                                                                      |
| `maxSelections`                                         | none      | Limit in multiple mode. Further selections are ignored.                                                                                                          |
| `rangeDisabledPolicy`                                   | `'allow'` | `'reject'` ignores a range end that would include disabled periods; `'truncate'` ends the range before the first disabled period, keeping the first click fixed. |
| `onSelectionChange(value, change)`                      |           | Value type follows the mode.                                                                                                                                     |

| Mode         | Value type                                                                             |
| ------------ | -------------------------------------------------------------------------------------- |
| `'none'`     | `null`                                                                                 |
| `'single'`   | `Date \| null`                                                                         |
| `'multiple'` | `readonly Date[]` (sorted, unique)                                                     |
| `'range'`    | `{ start: Date; end: Date \| null } \| null` (inclusive; `end: null` while incomplete) |

Methods:

- `select(date)`, `deselect(date)`, `clearSelection()`, `setSelection(value)`;
- `getSelection()`, `isSelected(date)`, `isSelectable(date)`;
- `setRangePreview(date | null)`.

Day cells add `isSelected`, `isRangeStart`, `isRangeEnd`, `isInRange`, `isRangePreview` and `select()`.

Behaviour:

- **Single:** selecting the selected day deselects it, unless `selectionRequired` is set.
- **Multiple:** each selection toggles the period.
- **Range:** the first click starts a range. The second click completes it; a click before the start swaps the ends. A click on a complete range starts a new one. Completing a range clears `rangePreview`.
- **Disabled periods cannot be selected:** skipped days, days outside `minDate`/`maxDate` (they bound selection as well as navigation) and days rejected by `isDateDisabled`.
- **Values are start-of-period Dates** in the configured zone. The range end is the start of the last selected period, so ranges are inclusive (see date-semantics.md).

**Switching policies (see [switching calendar and time zone](design-decisions.md#switching-calendar-and-time-zone)):**

- Day selections keep their civil days when the calendar system changes, and keep their civil-day identity when the time zone changes (reported with reason `'time-zone-change'`).
- Month and year selections keep their anchor (the start of the period when it was selected) and are
  reinterpreted. Selecting March 2024 in Gregorian and switching to Hebrew selects Adar I 5784, the month that contains 2024-03-01.

`rangePreview` is a state slice. It can be controlled like the others, and updating it reports reason `'range-preview'`.

## Month view (`monthViewFeature`)

Options:

- `fixedWeeks` (`true` means at least 6 rows; a number means at least that many; months are never truncated);
- `showOutsideDays` (default `true`);
- `weekNumbering` (`'none' | 'iso' | 'locale'`);
- `monthStep`.

`getMonthModel()` returns a `MonthModel` with:

- `id`, `calendarSystem`, `start` and `end`;
- `year`, `month`, `monthCode` and `isLeapMonth`;
- `era` and `eraYear`;
- `daysInMonth` and `monthsInYear`;
- localized `label` and `monthLabel`;
- `weekdays` headers;
- `weeks`.

**Random access** for virtualized or infinitely scrolling month lists:

- `getMonthModelAt(origin, offset)` returns the month `offset` months after the month containing `origin`
  (negative: before), without changing the state. Keep `origin` fixed (for example today) and map list
  indexes to offsets. Models are decorated with the current selection, bounds and today, and memoized
  like the month view's own models.
- `getMonthOffset(origin, date)` is the inverse: the offset of the month containing `date`. Use it to
  scroll to a date and to size a list from `minDate`/`maxDate`.

Both use calendar arithmetic, so offsets count Hebrew leap months and 13-month years correctly. The
[infinite-months](../examples/infinite-months/) example renders 1200 months with TanStack Virtual.

Each week row has an `id`, `start`, `end`, an optional `weekNumber` (labelled `'iso'` or `'locale'`) and its `days`.

A `DayCell` has:

| Field                                    | Meaning                                                              |
| ---------------------------------------- | -------------------------------------------------------------------- |
| `id`                                     | rendered-cell identity (unique per grid)                             |
| `dayKey`                                 | civil-day identity, e.g. `hebrew:2024-03-01`                         |
| `date`                                   | start of the civil day in the configured zone                        |
| `fields`                                 | `CalendarDateFields` (month code, era, leap year, …)                 |
| `label`, `fullLabel`                     | localized day number and full date (for accessible names)            |
| `isToday`, `isWeekend`, `isOutsideMonth` |                                                                      |
| `isSkipped`                              | the day does not exist in the zone (e.g. 2011-12-30 in Pacific/Apia) |
| `isDisabled`                             | skipped, or outside `minDate`/`maxDate`                              |

Models are memoized in two layers (see [memoization](design-decisions.md#memoization)):

- the structural grid (dates, fields, ids) is recomputed when the calendar system, zone, week start or grid options change;
- labels and flags are recomputed when the locale, bounds or today change.

## Views

Every view is a feature. Install only the views you render: unused views are tree-shaken (verified:
a month-only picker bundle contains no other view). All views use calendar arithmetic and work in every
supported calendar system (parameterized tests over all 16 calendars).

| Feature                                         | View id        | API                                   | Period / navigation step                                          |
| ----------------------------------------------- | -------------- | ------------------------------------- | ----------------------------------------------------------------- |
| `dayViewFeature`                                | `day`          | `getDayModel()`                       | one civil day                                                     |
| `weekViewFeature`                               | `week`         | `getWeekModel()`                      | the week starting on `weekStartsOn` / `daysInWeek` days           |
| `monthViewFeature`                              | `month`        | `getMonthModel()`, `getMonthModels()` | `numberOfMonths` months / `monthStep` months                      |
| `monthPickerViewFeature`                        | `month-picker` | `getMonthPickerModel()`               | the calendar year / 1 year                                        |
| `yearViewFeature` (requires `monthViewFeature`) | `year`         | `getYearModel()`                      | the calendar year / 1 year                                        |
| `yearsViewFeature`                              | `years`        | `getYearsModel()`                     | `yearCount` years (default 12) / `yearStep` (default `yearCount`) |

- **Day:** `DayModel` is a `DayCell` plus `end` and `durationMinutes` (elapsed: 1380 or 1500 on DST days).
- **Week:** `visibleWeekdays` (e.g. `[1, 2, 3, 4, 5]` for a workweek) filters the days; the period stays
  the full week. `weekNumbering` is shared with the month view. `label` is a localized range ("Mar 11 – 15, 2024").
- **Multi-month:**
  - `numberOfMonths` consecutive months share one state and selection engine;
  - a day that appears in two grids has one `dayKey` and two cell `id`s, with identical selection flags;
  - the visible range spans the first grid start to the last grid end.
- **Month picker:**
  - `months` contains every month of the calendar year (13 in Hebrew leap years and in Coptic/Ethiopic);
  - each `MonthCell` has `monthCode`, `isLeapMonth`, `isCurrent`, `isDisabled` (outside bounds), selection flags (when `selectionGranularity: 'month'`), `select()` and `goTo()`.
- **Year:** a `MonthModel` grid for every month, using the month view's grid options.
- **Years:**
  - pages are aligned to multiples of `yearCount` in the calendar's own year numbering;
  - each `YearCell` lists `eras` inside the year, for example Japanese 2019: `heisei 31` then `reiwa 1` from May 1;
  - years are identified by their start date, so era transitions never duplicate or drop a year.
- `YearInfo` (month picker and year view) carries `year`, `era`, `eraYear`, `eras`, `monthsInYear`, `daysInYear` and `inLeapYear`.

### Custom views

A feature can contribute any view with `{ id, getPeriod, getRenderedRange?, navigate, getModel }` (see
`CalendarViewDefinition`). Its id joins `getView()`/`setView()` types and its model joins `getViewModel()`.
Helpers available on the context: `engine`, `getAnchor()`, `getToday()`, `getDayDate()`, `formatDate()`,
`formatDateRange()`, `memo()`, `selection` (flags, availability, `selectDay`) and `goToDay()`.

## Events (`eventsFeature<TEvent>()`)

```ts
interface Appointment {
  id: string
  title: string
  startsAt: Date
  endsAt: Date
  allDay: boolean
}

const appointments = eventsFeature<Appointment>() // module scope: features must be stable

const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature, weekViewFeature, appointments],
  events, // consumer-owned, never mutated; keep the array reference stable
  getEventId: (event) => event.id,
  getEventStart: (event) => event.startsAt,
  getEventEnd: (event) => event.endsAt,
  getEventAllDay: (event) => event.allDay,
})
```

- **Typed accessors.** For the conventional shape `{ id, start, end?, allDay? }` (`eventsFeature()` with no type argument) accessors are optional. For other shapes `getEventId` and `getEventStart` are required at the type level.
- **Normalization** (see [event pipeline and layout](design-decisions.md#event-pipeline-and-layout)) is lazy and memoized on the `events` reference, the accessor references and the time zone. Calendar-system, locale, navigation and selection changes never re-normalize.
- **Invalid events are excluded and reported**, never silently repaired. `getEventIssues()` returns `missing-id`, `duplicate-id` (first wins), `invalid-start`, `invalid-end` and `negative-duration`.
- **A missing end** gives a zero-duration timed event, or a one-day all-day event.
- **`EventModel<TEvent>`:** `id`, `original` (the consumer object), `start`, `end` (exclusive), `allDay` and `durationMinutes` (elapsed). Order: start, longer first, then id. This is deterministic for any input order.
- **All-day events use civil days** (see [all-day events](design-decisions.md#all-day-events)): `start` is the start of the first civil day and `end` the start of the day after the last one. An end exactly at a day start excludes that day; an end mid-day includes it. A DST week is not 7 × 24 h.
- **Changing the time zone** keeps timed instants, while all-day days are re-derived from the original Dates.

Queries use half-open intersection. An event that begins before the range still appears. A zero-duration
event matches when `rangeStart <= start < rangeEnd`.

| Method                                            | Returns                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------- |
| `getEvents()`, `getEvent(id)`, `getEventIssues()` | all valid events, one by id, issues                                         |
| `getVisibleEvents()`                              | events intersecting the visible `fetch` range                               |
| `getEventsForDate(date)`                          | events intersecting the civil day of `date`                                 |
| `getEventsInRange({ start, end })`                | events intersecting the range                                               |
| `getEventSegments(range)`                         | one clipped `EventSegment` per event                                        |
| `getDailyEventSegments(range)`                    | `{ dayKey, start, end, segments }` per civil day (23/25-hour days included) |

`EventSegment` has `id` (`eventId@periodKey`), `event`, `start`, `end`, `allDay`, `continuesBefore` and
`continuesAfter`. Segments of one event tile its visible part exactly (property-tested across calendars and zones).

Size: the events feature adds about 1.5 kB gzip and is absent from bundles that do not install it.

## Time grid (`timeGridFeature`)

Options:

- `slotDurationMinutes` (default 30);
- `snapDurationMinutes` (default: slot duration);
- `startTime` / `endTime` as wall-clock `HH:MM` (defaults `00:00` / `24:00`; overnight ranges are not supported);
- `timeDisambiguation` (default `'compatible'`);
- `visibleWeekdays`.

`getTimeGrid()` returns a column per civil day of the active view's period. `getTimeGridColumn(date)` returns the column of one day.

Slots follow [DST and time slots](design-decisions.md#dst-and-time-slots):

- boundaries are every possible instant of each wall-clock grid point plus the time-zone transitions;
- a repeated hour gives two slots with distinct ids (`isRepeated`), and a nonexistent hour gives no slot;
- slots touching a transition are `isShortened`/`isLengthened`, and the grid stays aligned to the wall clock (Lord Howe 30-minute shifts);
- days are 23, 23.5, 24.5 or 25 hours long.

Each `TimeSlot` has `start`, `end`, `durationMinutes` (elapsed), `offsetMinutes` (elapsed from the column start), `wallClock`, `label`, `dayKey` and `id`.

## Event layout (`eventLayoutFeature(events, algorithms?)`)

```ts
const appointments = eventsFeature<Appointment>()
const layout = eventLayoutFeature(appointments) // depends on the events feature
createCalendar({ features: [weekViewFeature, timeGridFeature, appointments, layout], maxEventLanes: 3, … })
```

- `getTimedEventLayout(column)` returns `TimedEventLayout` for the timed segments of a time-grid column:
  - `column`, `columnCount`, `columnSpan` within the collision group;
  - `startOffsetMinutes` and `durationMinutes` on the same elapsed axis as the slots;
  - `slotIndex` and `slotFraction`.

  Adjacent events share columns, and spans extend into free columns.

- `getRowEventLayout({ days, include?, maxLanes? })` returns lanes for a row of day cells (`WeekRow.days`, `WeekModel.days`):
  - each placement has `startColumn`, `columnSpan`, `lane` and `isHidden`;
  - `hiddenByDay[column]` lists the hidden segments per day in layout order, and `hiddenCountByDay` their counts. This is the data for "+N more"; what a click on it does (popover, jump to the day view, nothing) is up to the app;
  - `include` is `'all'`, `'all-day'` or `'timed'`;
  - with hidden weekdays (workweek), an event is split at the gap, with continuation flags;
  - `maxLanes` limits this row's visible lanes, replacing `maxEventLanes` (see below).
- Options: `maxEventLanes`, and `eventOrder(a, b)` (applied before the built-in start, longer-first and id order).
- Results are deterministic for any input order (property-tested). A lane limit only marks lanes past it as hidden; it never moves an event to another lane. No pixels, CSS or DOM.
- **Replacement and disabling:** `eventLayoutFeature(events, { timed, row })` accepts custom `TimedLayoutAlgorithm` / `RowLayoutAlgorithm`. The defaults are exported as `defaultTimedLayout` and `defaultRowLayout`. Leaving the feature out disables layout and removes its code.

Custom features can reach another feature's API with `context.getFeatureApi(feature)` (declare it in `dependencies`).

### Fitting lanes to the cell height

`getRowEventLayout({ days, maxLanes })` takes a lane limit per row. It replaces `maxEventLanes` for that
call, and leaving it out keeps the option. The core has no DOM, so the number comes from the app. The
adapters measure it from what is rendered, like `dayMaxEvents: true` in FullCalendar, with no pixel
constants:

- `useRowLaneLimit(rowRef)` in React and Vue, `createRowLaneLimit()` with `use:lanes.observe` in Svelte.
- Mark event bars with `data-lane={placement.lane}` and "+N more" with `data-lane-more`. The hook
  measures where lane 0 starts, the distance between lanes (bar height plus any gap or margin) and the
  height of "+N more", and counts how many lanes fit above it. A ResizeObserver and a MutationObserver
  keep the number current.
- The row's height must come from its container, not from its content: for example, weeks in a grid
  with `grid-template-rows: repeat(n, minmax(0, 1fr))`. Keep "+N more" from being stretched
  (`align-self: start`), because its own height is what gets reserved.
- The result is `undefined` ("no limit") on the server and until a bar is rendered. The first measured
  frame shows every bar; the limit applies before the browser paints. Before any "+N more" exists, one
  lane's height is kept free for it, so the count never flips back and forth. Minimum: 1 lane
  (`min` option).
- Options: `laneSelector`, `moreSelector`, `min`.
- Full example: [examples/vue-month-events](../examples/vue-month-events/).

## Timeline (`timelineFeature`, `timelineLayoutFeature(events)`)

A horizontal time axis for Gantt charts, resource schedules and timelines (view `timeline`).

```ts
const tasks = eventsFeature<Task>()
createCalendar({
  dateEngine,
  features: [timelineFeature, tasks, timelineLayoutFeature(tasks)],
  timelineScale: 'day', // 'hour' | 'day' | 'week' | 'month'
  timelineLength: 42, // days for 'hour' and 'day', weeks for 'week', months for 'month'
  timelineStep: 7, // how far next()/previous() move; default: timelineLength
})
```

- **The axis is measured in civil days** (`unit: 'day'`): a 23- or 25-hour day is still 1, so days have
  equal widths, and a month is as wide as its days (29 or 30 in Hebrew and Islamic calendars, 5 or 6
  for the Coptic 13th month). On the hour scale the unit is the elapsed hour, so a DST day has 23 or 25
  hour ticks, with a repeated hour twice. Positions are numbers; pixels are `position * width`.
- `getTimeline()` returns `ticks` (hours, days, weeks or months with `position`, `size`, `label`,
  `isCurrent`; day ticks carry their `DayCell`), every civil day as `days`, `groups` for the header band
  above the ticks (months, years, or days on the hour scale) and `secondaryGroups`: the months of each
  `secondaryCalendars` calendar as their own band.
- `getTimelinePosition(date)` and `getTimelineInstant(position)` convert both ways (round-trip exact):
  draw a "now" line, or turn the pointer into a date for interaction sessions.
- Periods start at the day, week (`weekStartsOn`) or month containing the active date.
- `timelineLayoutFeature(events)` adds `getTimelineLayout({ filter })`: bars with `startPosition`,
  `endPosition`, `lane` (overlapping events in one call never share a lane; touching ones may) and
  `continuesBefore`/`continuesAfter`. Rows are yours: one call per task or resource with a `filter`.
- Day adjustments move month and year bands; days, positions and bars stay on the same civil days.
- See the [gantt](../examples/gantt/) and [resource-schedule](../examples/resource-schedule/) examples.

## Event interactions (`eventInteractionsFeature(events)`)

Headless operations that never mutate consumer data. Each returns
`{ accepted: true, proposal }` or `{ accepted: false, reason, proposal? }`. Accepted proposals go to the matching callback.
Persistence, server sync, optimistic updates and rollbacks are the consumer's job.

| Method                                 | Proposal / callback                                                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `moveEvent(id, { start, allDay? })`    | `EventChangeProposal` (`kind: 'move'`) → `onEventChange`; keeps the duration. All-day ↔ timed conversion uses `defaultTimedEventDurationMinutes` (60). |
| `moveEventBy(id, { days?, minutes? })` | `days` are calendar days that keep the wall-clock time across DST; `minutes` are elapsed.                                                              |
| `resizeEvent(id, { start?, end? })`    | `kind: 'resize'`; all-day edges snap to civil days                                                                                                     |
| `createEvent({ start, end, allDay? })` | `EventCreateProposal` → `onEventCreate` (reversed drags are normalized)                                                                                |
| `deleteEvent(id)`                      | `EventDeleteRequest` → `onEventDelete`                                                                                                                 |
| `selectTimeRange({ start, end })`      | `SlotSelection` → `onSlotSelect`                                                                                                                       |
| `selectEvent(id \| null)`              | state slice `selectedEventId` (controllable) → `onEventSelect`                                                                                         |
| `clickEvent(id)` / `clickDate(date)`   | `onEventClick(event)` / `onDateClick({ date, dayKey, fields })`                                                                                        |
| `snapDate(date)`                       | the nearest snap boundary on the local wall clock                                                                                                      |

- `EventChangeProposal` carries `eventId`, `event` (model), `original` (consumer object), `previous` and `proposed` (`{ start, end, allDay }`).
- **Validation:** `validateEventCreate(proposal)` and `validateEventChange(proposal)` (moves and resizes, see `proposal.kind`) return `true`, `false` or a rejection message.
- **Built-in rejections:** `'unknown-event'`, `'invalid-duration'` (end ≤ start) and `'out-of-bounds'` (outside `minDate`/`maxDate`).
- **Snapping:** `snapDurationMinutes` (default `slotDurationMinutes`, else 30) on the local wall clock. Inside a repeated hour the nearest occurrence wins. Pass `{ snap: false }` for exact instants.
- `moveEventToDay(id, date)` moves to the civil day that contains `date` (a drop cell): timed events keep their wall-clock time, all-day events their day count.
- **No DOM.** There is no pointer tracking, drag-and-drop or browser event in core: the playground maps pointer gestures to these calls.

### Interaction sessions (framework-agnostic gestures)

Pointer gestures map to sessions. The consumer (or a DnD library such as dnd-kit) only turns pixels into
semantic positions; snapping, wall-clock rules, live validation and the preview are the library's job.

```ts
const session = calendar.beginEventMove(id, { grabOffsetMinutes }) // or beginEventResize(id, 'end')
// or beginEventCreate(anchor)
session.update({ instant: calendar.getTimeGridInstant(column, y / pxPerMinute) }) // time grid
session.update({ day: cell.date }) // day cell
session.update({ day: cell.date, allDay: true }) // all-day row (converts)
session.commit() // → onEventChange / onEventCreate, or { accepted: false, reason }
session.cancel()
```

- `update` returns the evaluated proposal. Built-in rules and validation hooks run live, but callbacks do not.
- The preview is published as the state slice `interactionPreview`: `{ kind, eventId, start, end, allDay, valid, reason? }`. It is controllable like any slice, and changes report reason `'interaction-preview'`.
- `getPreviewInColumn(column)` returns elapsed offsets in a time-grid column, and `getPreviewInRow(days)` returns `startColumn`/`columnSpan` in a row of day cells.
- Only one session is active. Starting another ends the previous one, whose methods then return `'session-ended'`.
- Day positions are inclusive: creating across day cells includes the last cell.

## Custom features and views

See the tested custom-view example in [features.md](features.md#custom-features-and-views).

- `getView()` is typed as the union of installed view ids.
- `getViewModel()` is typed as the union of their models, discriminated by `view`.
- Misspelled options, options of features that are not installed and unknown view ids are compile errors.

Features can depend on other features (`dependencies`). A missing dependency, a duplicate feature or an API
name conflict throws `CalendarConfigurationError` at creation. Features whose types depend on a consumer
type use a factory with a type lambda (see [feature composition](design-decisions.md#feature-composition)).

## Measured size

See [performance.md](performance.md): 31.0 kB gzip for a Gregorian date picker (12.9 kB of library code),
36.7 kB for a week scheduler, 10.3 kB with a custom engine and no polyfill.

## React (`@day-kit/react`)

```tsx
import { monthViewFeature } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar, useCalendarState } from '@day-kit/react'

const dateEngine = createTemporalDateEngine()
const features = [monthViewFeature] as const // keep stable

function DatePicker() {
  const calendar = useCalendar({ dateEngine, features, selectionMode: 'single' })
  const month = calendar.getMonthModel()
  // render month.weeks / day cells; call day.select(), calendar.next(), …
}
```

- `useCalendar(options)` returns a stable instance. Options are applied in render without notifications.
  Option-driven transitions (time-zone change) and their callbacks run in a layout effect (see [React adapter](design-decisions.md#react-adapter)).
  The component re-renders when calendar state changes.
- Controlled state: `state` + `onStateChange` (or per-slice callbacks such as `onSelectionChange`).
  Fully, partially and uncontrolled usage are all supported.
- Callbacks and predicates are read at call time, so they are never stale. Keep `features` and `isDateDisabled` references stable.
- `useCalendarState(calendar, selector, isEqual?)` re-renders only when the selected value changes.
- `useRowLaneLimit(rowRef, options?)` returns how many event lanes fit a row, measured from the rendered
  bars. Pass it to `getRowEventLayout({ days, maxLanes })` (see [Fitting lanes to the cell height](#fitting-lanes-to-the-cell-height)).
- SSR: no host time zone or clock is read by default. Pass `timeZone` and a fixed `clock` (or `initialState.date`) for hydration-stable output.
- React is a peer dependency (`^19.0.0`). React 18 has not been verified yet.

## Vue (`@day-kit/vue`)

```vue
<script setup lang="ts">
import { monthViewFeature } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/vue'
import { computed } from 'vue'

const props = defineProps<{ locale: string }>()
const dateEngine = createTemporalDateEngine() // module scope in a real app
const features = [monthViewFeature] as const

// A getter (or a ref) keeps options reactive; a plain object is read once.
const calendar = useCalendar(() => ({
  dateEngine,
  features,
  locale: props.locale,
  selectionMode: 'single',
}))
const month = computed(() => calendar.getMonthModel())
</script>
```

- `useCalendar(options)` accepts a plain object, a ref or a getter, and returns the calendar instance for
  the component's lifetime. Every method call on it is tracked, so templates and `computed` values that
  read models update when the state or the options change.
- Option changes are applied before the component re-renders; option-driven transitions (time-zone
  change) and their callbacks run then, never during render.
- A `reactive()` options object is unwrapped with `toRaw`; pass `events` as a plain or `shallowRef` array
  so its reference stays stable.
- `useCalendarState(calendar, selector, isEqual?)` returns a readonly ref that changes only when the
  selected value changes.
- `useRowLaneLimit(rowRef, options?)` returns a readonly ref with how many event lanes fit a row
  (`undefined` until measured). It accepts a template ref, a ref or a getter (see
  [Fitting lanes to the cell height](#fitting-lanes-to-the-cell-height)).
- The subscription is removed when the component (or effect scope) is disposed. SSR works with
  `renderToString`; pass `timeZone` and a fixed `clock` for hydration-stable output.
- Vue is a peer dependency (`^3.5.0`). The full example is
  [examples/vue-date-picker](../examples/vue-date-picker/).

## Svelte (`@day-kit/svelte`)

```svelte
<script lang="ts">
  import { monthViewFeature } from '@day-kit/core'
  import { createTemporalDateEngine } from '@day-kit/core/temporal'
  import { createSvelteCalendar, fromCalendar } from '@day-kit/svelte'

  let { locale }: { locale: string } = $props()
  const dateEngine = createTemporalDateEngine() // module scope in a real app
  const features = [monthViewFeature] as const

  // A getter keeps options reactive; a plain object is read once.
  const calendar = createSvelteCalendar(() => ({ dateEngine, features, locale, selectionMode: 'single' }))
  const month = $derived(calendar.getMonthModel())
  const view = fromCalendar(calendar, (state) => state.view) // view.current
</script>
```

- `createSvelteCalendar(options)` accepts a plain object or a getter and returns the calendar instance.
  The names follow Svelte's conventions (`create…`, `from…` with `{ current }`), not React's `use…`.
- Every method call is reactive through `createSubscriber` from `svelte/reactivity`: templates,
  `$derived` and `$effect` that read models re-run when the state or the options change. The
  subscription ends when no effect reads the calendar any more.
- The options getter is read when the calendar is used, so props and `$state` in it are tracked like any
  other dependency. Option-driven transitions (time-zone change) and their callbacks run in a microtask,
  never during rendering.
- `fromCalendar(calendar, selector, isEqual?)` returns `{ current }`, which changes only when the
  selected value changes.
- `createRowLaneLimit(options?)` returns `{ current, observe }`: put `use:lanes.observe` on a row and
  read `lanes.current` (how many event lanes fit, `undefined` until measured). One instance per row
  (see [Fitting lanes to the cell height](#fitting-lanes-to-the-cell-height)).
- No runes inside the adapter: it is plain JavaScript and works in any Svelte 5.7+ project, including
  SSR (`svelte/server`). The full example is [examples/svelte-date-picker](../examples/svelte-date-picker/).
