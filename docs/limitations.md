# Known limitations

> Each item links to the page with details.

## Dates and calendar systems

- **chinese and dangi follow the runtime's ICU data.** The polyfill computes them from `Intl.DateTimeFormat`,
  so results can differ between runtimes and from native Temporal (447 and 120 differing days over
  1900-2100 in Node 26.12). See [calendar-systems.md](calendar-systems.md#known-limitations).
- **Labels come from the runtime's `Intl` data.** Missing locale data is not detected: Chromium resolves
  `uz` but prints root patterns ("M01 Mon"). If `Intl` cannot format a calendar, formatting throws
  `FormattingNotSupportedError` rather than showing another calendar's labels.
- **Browser `Intl` bugs.** Chromium lacks some `dateStyle` patterns (Hebrew `full` is worked around), and
  `islamic-umalqura` formatting has a known Chromium-on-Android bug.
- **`formatDateTime` ignores `dayAdjustment`.** It formats an instant; use `formatDate` (or the model
  labels) for dates of an adjusted calendar. Date ranges from `formatDateRange` keep the adjusted
  calendar's weekday, which matters only for formats that include a weekday.
- **Week numbers.** Only `iso8601` has calendar-specific week numbers. Other calendars use ISO or locale
  week numbering (`weekNumbering`).
- **Range.** Dates are limited to the `Date` range (±8.64e15 ms); leaving it throws `DateRangeError`
  ([date-semantics.md](date-semantics.md#10-supported-range)).

## Time grid and events

- **No overnight grids.** `startTime` must be before `endTime`, so a grid from 22:00 to 06:00 is not
  possible.
- **One interaction session at a time.** Starting a session ends the previous one.
- **No recurrence.** RRULE, iCalendar parsing, resources and multi-resource calendars are not part of the
  initial release. Expand recurring events into instances before passing them in.
- **No built-in virtualization.** The views compute models for their whole visible range. For long
  scrolling lists, read months on demand with `getMonthModelAt(origin, offset)` and events with range
  queries, and let a virtualizer decide what to render (see the infinite-months and virtual-agenda
  examples).
- **No prefetch range.** `getVisibleRange().fetch` currently equals `rendered`.
- **Stable inputs.** `events`, accessors, `features` and `isDateDisabled` are compared by reference. A new
  `events` array on every render re-normalizes all events ([performance.md](performance.md#input-contract)).

## Packaging and frameworks

- **ESM only.** There is no CommonJS build.
- **React 19 only (verified).** The peer range is `^19.0.0`; React 18 has not been tested.
- **Adapters exist for React, Vue and Svelte.** Other frameworks can use `createCalendar` and
  `subscribe` directly. The Vue adapter requires Vue 3.5 or later, the Svelte adapter Svelte 5.7 or later.
- **Types are verified with TypeScript 6.0** (`bundler` and `node16` resolution). Earlier versions are
  not tested.
- **The engine must stay stable.** Replacing the `dateEngine` option with an engine of another kind throws.

## Responsibilities outside the library

- **Accessibility**, styles and markup ([accessibility.md](accessibility.md)).
- **Drag and drop.** Core has no DOM or pointer code. It maps semantic positions (an instant or a day) to
  proposals; turning pixels into positions is the app's job (the playground uses dnd-kit).
- **Persistence.** Edits are proposals passed to callbacks. Saving, syncing, optimistic updates and
  rollback are the app's job.
