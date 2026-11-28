# Architecture

> Status: **implemented**. The reasons behind it are in [design-decisions.md](design-decisions.md).

## Goal

The goal is a headless calendar _engine_. A date picker, a range picker, a year overview and a week scheduler
are configurations of one core: the same state, navigation, models and date engine with different features.

## Layers

```text
apps/playground, examples/ (React UI, DOM interaction, dnd-kit)
        │  uses only public APIs
@day-kit/react, @day-kit/vue, @day-kit/svelte (framework integration only)
        │
@day-kit/core (state, features, views, models, selection, events, layout)
        │  DateEngine contract only
@day-kit/date-engine (contracts, errors) ── /temporal, /temporal-gregorian (implementations)
        │  only inside src/temporal/
temporal-polyfill/{implementation, full/implementation}
```

Boundary rules are enforced by ESLint `no-restricted-imports` and by architecture tests:

- `date-engine` imports nothing from the workspace.
- Only `packages/date-engine/src/temporal/**` imports temporal-polyfill, and only through the two `*/implementation` entrypoints (see [polyfill entrypoints](design-decisions.md#polyfill-entrypoints)).
- `core` imports `@day-kit/date-engine` _contracts_ only, never `/temporal*` (except the thin re-export entrypoints `core/src/temporal*.ts`).
- `core` imports no framework. Each adapter (`react`, `vue`, `svelte`) imports only `@day-kit/core` and its own framework.
- No package's built `.d.ts` mentions Temporal.

## Date engine

`DateEngine` is an object of pure functions over library-owned types:

- `Instant`: branded epoch ms;
- `CalendarDate`, `LocalDateTime`: opaque handles;
- `ZonedDateTimeFields`: a plain record (an instant plus a zone gives a zoned value);
- `CalendarPeriod`, `CalendarDuration`, `CalendarDateFields`: plain records.

Operation groups:

| Group        | Operations                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| conversion   | `instantFromDate`, `dateFromInstant`, `now(clock)`                                                                           |
| civil days   | `toCalendarDate(instant, tz, cal)`, `startOfDay(date, tz) -> { instant, isSkipped }`, `isSkippedDay`                         |
| construction | `calendarDateFromFields({ year, monthCode, day }, cal, overflow)`, `withCalendar`                                            |
| arithmetic   | `addDays/Weeks/Months/Years(date, n, overflow)`, `diffDays(a, b)`                                                            |
| comparison   | `compareDates`, `isSameDay`, `toDateKey` (stable identity key incl. calendar)                                                |
| periods      | `startOfWeek(date, weekStartsOn)`, `startOfMonth`, `startOfYear`, `period(unit, date) -> [start, end)`                       |
| iteration    | `monthsOfYear(date)` walks real month boundaries, never `1..12`                                                              |
| fields       | `getDateFields(date) -> CalendarDateFields` (weekday 0 = Sunday)                                                             |
| zones        | `resolveLocalDateTime(local, tz) -> unique / repeated / nonexistent`, `getTimeZoneTransitions(tz, range)`, `isValidTimeZone` |
| intervals    | `intersect(a, b)`, `overlaps(a, b)` on half-open instants                                                                    |
| formatting   | `createFormatter(locale, cal, tz, options)` (cached), `formatToParts`                                                        |
| capabilities | `name`, `getSupportedCalendarSystems()`, `isCalendarSystemSupported(id)`                                                     |

The conformance suite (`packages/date-engine/tests/conformance/`) is a function of an engine. It is used for
the temporal engines now and for a native one later.

## Core

### Calendar instance

`createCalendar(options)` returns a stable object composed from the core API and feature APIs (see [feature composition](design-decisions.md#feature-composition)). It holds:

- an **options ref**, replaced by `setOptions`;
- a **store** (see [state management](design-decisions.md#state-management)) with internal state as instants, effective-state memo and subscriptions;
- **memo layers** (see [memoization](design-decisions.md#memoization));
- feature APIs as closures over a shared `CalendarContext` (`engine`, `getOptions`, `store`, `memo`).

Core state is `{ date, view, selection }`; date selection is part of core (see [feature composition](design-decisions.md#feature-composition)). Features add slices,
for example `eventSelection` from event-selection.

Internally, day-valued state (the anchor date, day selections) is stored as calendar-independent ISO civil
days (engine handles in the `iso8601` calendar), not as instants. Calendar switches therefore preserve the
civil day by construction, and time-zone switches preserve civil-day identity (see [switching calendar and time zone](design-decisions.md#switching-calendar-and-time-zone)). The public `Date`
is derived as the start of that civil day in the active zone.

### Views

A view definition supplies:

- `id`;
- `getPeriod(anchor, ctx)`, the primary period;
- `getRenderedRange(ctx)`, which includes outside-month cells;
- `navigate(anchor, direction, ctx)`;
- `getModel(ctx)`, returning a discriminated `ViewModel` with a `view` tag.

Built-ins (`day`, `week`, `month`, `month-picker`, `year`, `years`) are features. Custom views use the same contract.

`getVisibleRange()` returns `{ period, rendered, fetch }` as half-open Date intervals:

- `period` is the primary calendar period;
- `rendered` covers all generated cells;
- `fetch` equals `rendered` by default and can be overridden by event features.

`onVisibleRangeChange` fires only when the effective `fetch` range changes, compared by instants.

### Navigation (core)

- `next`/`previous` move the anchor by the active view's step, using calendar arithmetic.
- Multi-month uses `monthStep` and years uses `yearStep`.
- `min`/`max` clamp the anchor. `canNavigateNext`/`canNavigatePrevious` check whether the _target period_ intersects `[min, max]`.

**Day-of-month anchor.** `next()` from Jan 31 lands on Feb 28/29 (overflow `constrain`), and the next `next()`
lands on Mar 31. The preferred day (31) is kept in a non-public navigation memory. It is reset whenever the
date is set by anything other than period stepping (goToDate, selection, today, controlled change).

Leap months follow engine arithmetic (`addMonths` / `addYears` with `constrain`). For example, `M05L`
(Adar I) plus one year in a non-leap year becomes `M06` (Adar). This is documented and tested.

### Selection (core)

- Mode (`none`, `single`, `multiple`, `range`) and granularity (`day`, `month`, `year`) are separate options.
  Types are discriminated on the mode literal.
- Values are Dates at the start of the selected civil day, month or year.
- Range length uses `diffDays` (calendar days), never milliseconds.
- `rangeDisabledPolicy: 'allow' | 'reject' | 'truncate'` applies when a range crosses disabled dates.

### Events, time grid, layout, interactions (features)

The pipeline is normalize, index, query, segment, layout (see [event pipeline and layout](design-decisions.md#event-pipeline-and-layout)). The time grid follows [DST and time slots](design-decisions.md#dst-and-time-slots).
Interactions produce `EventChangeProposal { eventId, original, proposed, reason }` and go through validation
hooks. Core never mutates events and never touches the DOM.

## Framework adapters

`@day-kit/react` and `@day-kit/vue` export `useCalendar(options)` and `useCalendarState(calendar, selector)`;
`@day-kit/svelte` exports `createSvelteCalendar(options)` and `fromCalendar(calendar, selector)`, following
Svelte's naming.
Adapters contain no calendar logic: they create the instance, keep its options in sync and connect its
subscription to the framework's rendering ([React adapter](design-decisions.md#react-adapter),
[Vue adapter](design-decisions.md#vue-adapter), [Svelte adapter](design-decisions.md#svelte-adapter)).

## Packaging

The packaging decisions (ESM-only builds with tsdown, publint and attw checks, tarball-based consumer
fixtures and bundle-content assertions) are recorded in [packages and build](design-decisions.md#packages-and-build) and [tree-shaking](design-decisions.md#tree-shaking).
