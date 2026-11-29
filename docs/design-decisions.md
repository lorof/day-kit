# Design decisions

Why day-kit is built the way it is. Each entry gives the decision, the reason and the cost. Read this
before "simplifying" one of them: most exist to keep a guarantee that is easy to break by accident. How the
pieces fit together is in [architecture.md](architecture.md); exact behaviour is in
[date-semantics.md](date-semantics.md) and [public-api.md](public-api.md).

## Date engine types

**Decision.** Instants are branded epoch-millisecond numbers (`Instant`). Calendar-bound values
(`CalendarDate`, `LocalDateTime`) are opaque handles whose runtime value belongs to the engine (Temporal
objects today). Periods, durations, fields and zoned wall-clock values are plain library records.

**Why.** Instants are the most frequent values (events, layout, selection, ranges), and as numbers they are
cheap and backend-independent. Calendar values need rich calendar behaviour; wrapping them in records
would rebuild a Temporal object on every operation. Brands are declared in our own `.d.ts`, so no public
declaration mentions Temporal.

**Cost.** Handles from two engines must not be mixed (one calendar owns one engine, so the public API
cannot do it). Precision below one millisecond is not supported, the same as `Date`.

## Polyfill entrypoints

**Decision.** Only `packages/date-engine/src/temporal/**` imports temporal-polyfill, and only
`temporal-polyfill/implementation` (Gregorian) and `temporal-polyfill/full/implementation` (all calendars).
ESLint and an architecture test reject every other import; a test scans the built `.d.ts` for Temporal.

**Why.** The other entrypoints (`temporal-polyfill`, `/full`, `fns/*`) delegate to a native
`globalThis.Temporal` when one exists. Behaviour would then depend on the runtime (chinese and dangi
differ on hundreds of days between the polyfill and native Temporal), and tests on a runtime with native
Temporal would never run polyfill code. Moving to native Temporal must be a deliberate engine swap checked
by the conformance suite.

**Cost.** About 12 kB gzip more than the functional `fns` API for a minimal picker.

## Explicit engine

**Decision.** `dateEngine` is a required option. Engines come from separate entrypoints:
`@day-kit/core/temporal` (16 calendars) and `@day-kit/core/temporal-gregorian` (`gregory`, `iso8601`).
Unsupported calendars throw `CalendarSystemNotSupportedError`; there is no fallback.

**Why.** Not importing a module is the only reliable way to keep it out of a bundle. A default engine
inside core would always pull in the polyfill; a global registry is shared mutable state. A runtime
`calendarSystem` option cannot shrink a bundle, and we do not claim it does. `pnpm verify:packages` builds
a consumer with a stub engine and fails if any polyfill code is present.

**Cost.** One extra line in every setup. The Gregorian engine saves only about 3.7 kB gzip; the split exists
mainly to keep the exclusion seam honest.

## Native Date ownership

**Decision.** Every `Date` that enters the library is validated and converted to an `Instant`. Internal
state, caches and memo keys hold instants and engine handles only. Public snapshots and models contain new
`Date` objects, created once per recomputation and reused while memoized.

**Why.** `Date` is mutable and cannot be frozen. Storing consumer Dates would let any mutation corrupt
state; cloning on every read would break referential stability (and `useSyncExternalStore`). With
instants inside, mutating a returned Date can only make that one snapshot wrong. Consumer Dates are never
mutated.

**Cost.** One allocation per exposed Date per recomputation. Controlled `state.date` and `selection` are
read by reference, so mutating them in place goes unnoticed: pass new Dates, as with React state.

## Civil days

**Decision.** A `Date` maps to the civil day that contains it in `timeZone`. A civil day maps back to the
_start of that day_ in `timeZone`: local midnight, or the first existing instant when midnight is skipped.
Skipped days (Pacific/Apia, 2011-12-30) stay in grids as `isSkipped`, disabled cells. The default time
zone is `'UTC'`; core never reads the host zone or clock implicitly, and "today" comes from an injectable
`clock`.

**Why.** UTC-midnight Dates are wrong in every zone except UTC. Dropping skipped days would break weekday
columns. Reading the host zone or clock would make server and client render different output.

**Cost.** A skipped cell's `date` equals the next day's `date`, so cells must be keyed by `id`, not by
instant. Midnight rollover needs `calendar.refresh()`; core runs no timers.

## All-day events

**Decision.** An all-day event covers the civil days from the day containing `start` up to `end`
(exclusive when `end` is exactly a day start, otherwise the day containing `end` is included). Its interval
is computed from day starts by the engine, never as N × 24 hours.

**Why.** All-day events are civil-day spans; DST weeks are not 7 × 24 hours, and a day can be 23 or 25
hours long.

**Cost.** Consumers can only pass instants, so after a time-zone change all-day days are re-derived from
the original instants and an event can land on another day. Floating dates are not supported; a per-event
time-zone accessor could be added later without breaking changes.

## Switching calendar and time zone

**Decision.** Changing the calendar system rewrites nothing: instants keep their values and models are
recomputed. Month and year selections keep the instant they were selected at and are reinterpreted.
Changing the time zone keeps the _civil day_ of calendar state (the anchor, day selections), as one
transaction with reason `'time-zone-change'`. Consumer data (events, `minDate`/`maxDate`) is never
rewritten.

**Why.** "I selected June 1" should stay June 1 in a date picker. State belongs to the calendar and
expresses civil intent; options and events belong to the consumer, and the library has no authority to
change them.

**Cost.** Two rules instead of one. When both change in one `setOptions`, the time-zone rule runs first
(the two commute for day-valued state).

## DST and time slots

**Decision.** The engine resolves wall-clock times as unique, repeated or nonexistent; the default policy
is `'compatible'` (a gap resolves forward, an overlap to the earlier instant). Slot boundaries are every
possible instant of each wall-clock grid point plus every time-zone transition. Repeated hours give two
slots with distinct ids, gaps give none, and slots touching a transition are shortened or lengthened.
Slot offsets and event layout share one elapsed-minute axis.

**Why.** Pure wall-clock stepping duplicates instants and drops the repeated hour. Pure elapsed stepping
drifts off the grid after a 30-minute transition (Lord Howe). A shared axis means an event can never fall
between slots inconsistently; a 25-hour day is simply 1500 minutes tall.

**Cost.** No overnight grids: `startTime` must be before `endTime`.

## Feature composition

**Decision.** Everything optional (views, events, time grid, layout, interactions) is a feature created by
`defineFeature` and passed in `features`. Feature types are described by a type lambda, so they can depend
on calendar-wide type parameters such as the selection mode. State, navigation, localization and date
selection are in core. Dependencies are explicit and validated at creation; nothing is registered
globally. The event type is captured by a factory, `eventsFeature<Appointment>()`.

**Why.**

- Full inference: the view union, view-model union, option names and callback signatures come from the
  installed features, and misspelled or uninstalled options are compile errors.
- Selection lives in core because TypeScript infers `selectionMode` only when it is declared directly in
  the options type, and every view decorates cells with selection state anyway.
- `createCalendar<Appointment>()` cannot work: TypeScript has no partial type-argument inference, so an
  explicit type argument would switch off feature inference.

**Cost.** A custom feature whose types depend on its own generics needs a factory, like the events feature.
Features must be stable references.

## State management

**Decision.** A framework-independent store. Each state slice is controlled when present in
`options.state`, otherwise internal. Every change is a transaction: compute the proposal, diff slices,
commit uncontrolled slices, call slice callbacks and `onStateChange` once, notify subscribers once.
`batch()` nests transactions. When a slice stops being controlled, the calendar continues from its last
controlled value.

**Why.** Controlled, uncontrolled and mixed usage with one code path. Callbacks fire for controlled slices
too, because they report proposals; a proposal fed back as controlled state produces no change, so loops
end. Reading models never calls callbacks.

**Cost.** Control is per slice: part of a slice (only `selection.start`) cannot be controlled.

## Memoization

**Decision.** Models are computed lazily in layers, each memoized by a shallow dependency list compared with
`Object.is`: structure (periods, ids, fields), labels (locale), decoration (today, selection, bounds),
events (normalization by `events`, accessors and time zone) and layout. `Intl.DateTimeFormat` instances are
cached per engine.

**Why.** Selecting a date recomputes only decoration; changing the locale only labels; changing the
calendar system does not re-normalize events. No deep equality anywhere.

The keyed memo is bounded (2048 entries, least recently used evicted first), so scrolling through years
of months with `getMonthModelAt` does not keep every model alive; an evicted model is just recomputed.

**Cost.** `events`, accessors, `isDateDisabled` and `eventOrder` are compared by reference: a new `events`
array on every render re-normalizes all events.

## Event pipeline and layout

**Decision.** Events go through separate memoized stages: normalize (accessors to instants, invalid events
excluded and reported by `getEventIssues()`), index (sorted by start), query (half-open intersection),
segment (clipped to days or rows) and layout. Layout lives in `eventLayoutFeature`, and its algorithms can
be replaced (`{ timed, row }`) or left out entirely. The defaults use greedy first-fit with an id
tie-break.

**Why.** Invalid data is never silently repaired, and there is no issue callback because callbacks must
not fire when a model is read. The id tie-break makes layout deterministic for any input order (property
tested). Adjacent events (`a.end == b.start`) never collide.

**Cost.** O(n log n) per collision group; very large single groups are not optimized. A plain sorted array
is the index until measurements justify more.

## Packages and build

**Decision.** Three published packages: `@day-kit/date-engine` (contracts and the Temporal engines),
`@day-kit/core` (re-exports the engine entrypoints, so consumers install only core) and `@day-kit/react`.
ESM only, built with tsdown (rolldown with `isolatedDeclarations` for declarations), checked by publint and
attw on every build. Every export has a `"@day-kit/source"` condition pointing at `src`, enabled by
`customConditions` in the monorepo tsconfig. TypeScript 6.0.

**Why.**

- date-engine is published because core's declarations reference its types; bundling them into core is
  fragile.
- No CommonJS because nothing requires it.
- The source condition lets editors, `tsc` and typescript-eslint resolve workspace packages without a
  built `dist` (missing or stale `dist` caused unresolved-type lint errors). Consumers ignore it, and `src`
  is published so the target exists.
- TypeScript 6.0 because typescript-eslint does not support 7 yet.

**Cost.** Consumers who need CommonJS must bundle. Upgrade to TypeScript 7 once typescript-eslint supports
it.

## Lockstep versions

**Decision.** Every published package (`@day-kit/date-engine`, `@day-kit/core` and every framework
adapter) always has the same version. They form one Changesets `fixed` group, so a change to any of
them releases all of them under the next shared version. An architecture test fails when a published
package is missing from the group or the versions differ.

**Why.** Users should never have to work out which adapter version matches which core:
`@day-kit/vue@2.3.0` goes with `@day-kit/core@2.3.0`. Packages pin each other exactly, so mixing
versions is not possible anyway.

**Cost.** Releases without changes for some packages (an adapter gets a new version when only core
changed). A new adapter must be added to the `fixed` list in `.changeset/config.json`; the list is
explicit because private workspace packages (examples, playground) have no version and break a glob.

## Tree-shaking

**Decision.** One `@day-kit/core` entry with named exports and `sideEffects: false`; no `/features` or
`/views` subpaths. Feature code (events, time grid, layout, interactions) lives only in feature modules,
never in utilities that views share.

**Why.** Consumer bundles built from packed tarballs show that the single entry drops every unused feature
and view. `pnpm verify:packages` asserts it on every run: the picker bundle contains no scheduler code, no
other views and no non-Gregorian data ([performance.md](performance.md)).

**Cost.** None measured. Subpaths would be added only if a bundle showed retention that one entry cannot
avoid.

## React adapter

**Decision.** `useCalendar` keeps one instance per component (`useState` initializer). Options are applied
during render with `setOptions(options, { notify: false })`, and re-applied with `commitOptions()` in a
layout effect, which also runs option-driven transitions such as the time-zone change. State is read with
`useSyncExternalStore`; `useCalendarState` is a local selector subscription.

**Why.** The first render must already see the latest props (syncing only in an effect would render stale
options once). The render-phase swap only replaces the options reference: it never notifies, and
everything derived from it is memoized by dependency, so a discarded concurrent render leaves no trace.
Callbacks never run during render. Callbacks and accessors are read at call time, so they are never stale.

**Cost.** The options swap is a deliberate exception to "no mutation in render" (TanStack Table does the
same). Strict Mode and SSR hydration are tested; concurrent rendering relies on `useSyncExternalStore`
without a dedicated test. React 18 is not verified.

## Vue adapter

**Decision.** `useCalendar(options)` takes a plain object, a ref or a getter and creates one instance per
component (or effect scope). It returns a frozen copy of the instance whose methods first read a
version ref; the calendar's subscription bumps that ref, and so does every options change, which a
`watch` applies with `setOptions(…, { notify: false })` followed by `commitOptions()`.
`useCalendarState` is a `shallowRef` updated from the subscription only when the selection changes.

**Why.** Vue tracks reads, not calls: models are plain data computed by the core, so the adapter makes
every read depend on one version ref instead of making the models reactive (deep reactivity would proxy
consumer data and break reference equality). A getter is the idiomatic way to pass props and refs as
options. The watcher runs before the component re-renders, so option-driven transitions and callbacks
never run during render, the same guarantee as in React.

**Cost.** Any state change invalidates every model read through that calendar; per-model granularity
would need finer subscriptions. A plain options object is read once, so changing options requires a
getter or a ref.

## Svelte adapter

**Decision.** `createSvelteCalendar(options)` takes a plain object or a getter. It returns a frozen copy of
the instance whose methods first read the options getter (applying a changed set with
`setOptions(…, { notify: false })` and scheduling `commitOptions()` in a microtask) and then call a
`createSubscriber` subscription to the calendar. `fromCalendar(calendar, selector)` returns `{ current }`
backed by its own subscriber and compares selections with `isEqual`. The adapter uses no runes and is
built like the other packages.

**Why.** `createSubscriber` (Svelte 5.7) is Svelte's own bridge for external stores: effects that read the
calendar re-run on its notifications and unsubscribe when they are destroyed, with no component lifecycle
code. Reading the options getter at use time makes props and `$state` in it ordinary dependencies, so no
`$effect` is needed, and the adapter stays plain JavaScript instead of shipping uncompiled `.svelte.js`
files. The names follow Svelte (`create…`, `from…` like `fromStore`) rather than React's `use…`, with the
`Svelte` prefix to avoid confusion with core's non-reactive `createCalendar`.

**Cost.** Transitions implied by an options change run one microtask after the render that changed the
options. As in Vue, any state change invalidates every model read through that calendar.

## Day adjustment

**Decision.** `calendarSystem` and each entry of `secondaryCalendars` accept `{ calendarSystem,
dayAdjustment }`. Core wraps the date engine once (`createAdjustedEngine`): a civil day D of a calendar
adjusted by `a` days is represented by the calendar date of D + a, and every conversion back to the civil
day (day start, ISO date, key, weekday, wall-clock time) removes the shift. All of core, including
`settings.engine`, uses the wrapped engine. Formatted dates take the calendar fields from the adjusted
date and the weekday from the civil day.

**Why.** An adjustment changes the mapping between civil days and calendar dates, which the engine owns.
Applying it at that boundary moves months, grids, navigation, today and labels together while civil
days (cells, selection, events, time grids) stay put, without adjustment code across core. One shape for
the primary and secondary calendars keeps the API to a single concept.

**Cost.** `formatDateTime` (instants) does not apply adjustments. Memos that key on the calendar system
also key on the adjustments.

## Timeline axis

**Decision.** The timeline measures its axis in civil days (elapsed hours on the hour scale), not in
ticks. A tick or band has a `position` and a `size` in those units; a month is as wide as its days.
Positions are numbers (no pixels), convertible both ways with `getTimelinePosition` and
`getTimelineInstant`. Bars come from a separate `timelineLayoutFeature(events)`, and rows are the
consumer's (a `filter` per row); there are no resources or dependencies in core.

**Why.** Gantt charts draw days with equal widths, also on 23- and 25-hour days, and bars must be
proportional to time, which equal-width month ticks would break (a 5-day Coptic month is not a 30-day
one). Civil days give both, in every calendar system. Rows, resources, dependencies and scheduling rules
differ per product and belong to the app or to a package on top (such as a Gantt package).

**Cost.** Durations within a day are proportional to its real length, so an hour on a 25-hour day is a
little narrower than on a normal day at the day scale; use the hour scale where hours must be equal.

## Lane limit measured in the adapters

**Decision.** `getRowEventLayout` takes `maxLanes` per call; `maxEventLanes` stays as the default for
every row. How many lanes fit a cell is measured by the adapters (`useRowLaneLimit`,
`createRowLaneLimit`) from the rendered DOM: the top of lane 0, the distance between lanes 0 and 1 and
the height of "+N more", marked with `data-lane` and `data-lane-more`. The measuring code is one file
copied into each adapter (`row-lane-observer.ts`); an architecture test keeps the copies identical.

**Why.** "As many events as fit", like FullCalendar's `dayMaxEvents: true`, depends on rendered sizes.
The core stays free of DOM, so the measurement belongs where the DOM is. Measuring positions instead of
taking pixel constants keeps sizes in one place (CSS) and counts gaps, margins and fonts as they are. A
per-row limit, instead of writing the measurement into the calendar options, keeps each row independent
and leaves the calendar options alone. Reserving one lane's height for "+N more" before it has ever
been rendered keeps the count from oscillating.

**Cost.** Three copies of about 100 lines, held together by a test rather than a shared package. The
row's height has to come from its container; a row that grows with its content always fits everything.
