# Date engine

> Status: **implemented**. Package: `@day-kit/date-engine` (internal; consumers install `@day-kit/core`, which
> re-exports the engine entrypoints).

The date engine is the only place in the library that performs calendar arithmetic. `@day-kit/core` uses the
`DateEngine` contract and never sees Temporal. See [date engine types](design-decisions.md#date-engine-types),
[polyfill entrypoints](design-decisions.md#polyfill-entrypoints) and
[explicit engine](design-decisions.md#explicit-engine).

## Entrypoints

| Entrypoint                                | Contents                                                          | Imports temporal-polyfill               |
| ----------------------------------------- | ----------------------------------------------------------------- | --------------------------------------- |
| `@day-kit/date-engine`                    | contract types, errors, instant and interval helpers, locale info | no                                      |
| `@day-kit/date-engine/temporal`           | `createTemporalDateEngine()`: all 16 calendar systems             | `temporal-polyfill/full/implementation` |
| `@day-kit/date-engine/temporal-gregorian` | `createGregorianDateEngine()`: `iso8601` and `gregory`            | `temporal-polyfill/implementation`      |

Neither engine reads, installs or modifies `globalThis.Temporal`. This is verified by tests.

### Measured consumer bundle size

The measurement used rolldown 1.3.4 with minification on a consumer that imports one entry and creates the engine, on 2026-11-28.

| Consumer imports                                       | min     | gzip    | Calendar data of non-Gregorian systems |
| ------------------------------------------------------ | ------- | ------- | -------------------------------------- |
| contracts only (`instantFromDate`, `intervalsOverlap`) | 0.6 kB  | 0.3 kB  | no                                     |
| `createGregorianDateEngine`                            | 64.3 kB | 21.1 kB | no                                     |
| `createTemporalDateEngine`                             | 73.4 kB | 24.7 kB | yes                                    |

Most of the size is the polyfill. The engine itself is about 4 kB gzip.

## Types

| Type                  | Runtime representation                | Purpose                                                                 |
| --------------------- | ------------------------------------- | ----------------------------------------------------------------------- |
| `Instant`             | branded `number` (epoch ms)           | absolute time; comparisons and elapsed arithmetic are number operations |
| `CalendarDate`        | opaque handle                         | a date in a calendar system, with no time and no zone                   |
| `LocalDateTime`       | opaque handle                         | a wall-clock date and time in a calendar system                         |
| `ZonedDateTimeFields` | record                                | the calendar date, wall-clock time and offset of an instant in a zone   |
| `CalendarPeriod`      | record `{ unit, start, end }`         | half-open calendar period                                               |
| `CalendarDuration`    | record                                | years, months, weeks and days (calendar arithmetic)                     |
| `CalendarDateFields`  | record                                | calendar metadata: month codes, eras, leap years, …                     |
| `LocalTimeResolution` | `unique` / `repeated` / `nonexistent` | how a wall-clock time maps to instants                                  |
| `DayStart`            | `{ instant, isSkipped }`              | the first instant of a civil day, with skipped-day detection            |

Handles must only be passed back to the engine that created them.

## Operations

All operations are pure, and errors are `CalendarError` subclasses with a `code`.

| Group        | Operations                                                                                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| capabilities | `getSupportedCalendarSystems`, `isCalendarSystemSupported`, `requireCalendarSystem`, `isFormattingSupported`, `canonicalizeTimeZone`                |
| civil days   | `toCalendarDate(instant, zone, calendar)`, `getDayStart(date, zone)`, `toZonedFields`, `getOffsetMilliseconds`, `now`                               |
| construction | `createDate(input, calendar, overflow = 'reject')`, `fromIsoDate`, `toIsoDate`, `withCalendar`, `getCalendarSystem`, `toKey`                        |
| metadata     | `getDateFields`, `getIsoWeek`                                                                                                                       |
| arithmetic   | `add(date, duration, overflow = 'constrain')`, `with`, `until(from, to, 'days' \| 'months' \| 'years')`, `compare`, `equals`                        |
| periods      | `startOfWeek`, `startOfMonth`, `startOfYear`, `getPeriod(date, 'day' \| 'month' \| 'year')`, `getWeekPeriod(date, weekStartsOn)`, `getMonthsOfYear` |
| wall clock   | `createLocalDateTime`, `resolveLocalDateTime`, `toInstant(local, zone, disambiguation)`, `getTimeZoneTransitions(zone, start, end)`                 |
| formatting   | `createCalendarDateFormatter`, `createInstantFormatter` (cached `Intl.DateTimeFormat`)                                                              |

Engine-independent helpers exported from the root entrypoint:

- `instantFromDate` (validates and never retains the `Date`), `dateFromInstant` (a fresh `Date` per call), `instantFromEpochMilliseconds`, `addMilliseconds`;
- the interval helpers `intervalsOverlap`, `intersectIntervals`, `intervalContains` (half-open; adjacent intervals do not overlap);
- `getLocaleWeekInfo` and `getLocaleTextDirection` (`Intl.Locale`, returning `undefined` when the runtime has no data).

## Semantics worth knowing

- **Weekdays** are 0 = Sunday … 6 = Saturday. The conversion from ISO numbering happens inside the engine.
- **Month iteration** walks real month boundaries (`add({ months: 1 })` from the first month) and never loops `1..12`.
- **Skipped days:** `getDayStart(2011-12-30, 'Pacific/Apia')` returns `{ isSkipped: true }` with the start of
  2011-12-31. Temporal's disambiguation would silently return the next day, so the engine detects it by a round trip.
- **Calendar-date formatting** formats the ISO date at noon UTC with `timeZone: 'UTC'`. Labels are therefore
  independent of the configured zone, and skipped days still get their own label.
- **Broken runtime patterns are detected.** A date-only formatter that yields time parts (Chromium, `he` +
  `hebrew` + `dateStyle`) falls back to equivalent component options, or throws `FormattingNotSupportedError`.
- **Formatting is never silently Gregorian.** If `Intl` resolves a different calendar than requested, the formatter throws `FormattingNotSupportedError`.
- **Range** is that of `Date` (±8.64e15 ms). Leaving it throws `DateRangeError`.
- **Precision** is milliseconds.

## Conformance suite

`packages/date-engine/tests/conformance/date-engine-conformance.ts` exports
`describeDateEngineConformance({ name, createEngine, expectedCalendarSystems, knownDeviations })`.

It uses only the public contract and checks:

- independently sourced reference dates (`reference-data.ts`);
- DST day lengths in seven zones;
- transitions;
- wall-clock resolution;
- the Apia skip;
- range errors;
- month tiling for every calendar;
- leap months;
- the Coptic epagomenal month;
- ISO week numbers;
- the absence of invented week numbers;
- formatting consistency.

It runs against:

1. the full polyfill engine;
2. the Gregorian-only engine;
3. **native Temporal** through the same factory, when the runtime has it (Node 26 does). This is a migration
   check, not a shipped engine. All modern fixtures pass on native Temporal 2026-11-28 (see `calendar-systems.md` for known historical differences).

Property-based tests (`fast-check`, fixed seed `20261128`) cover all 16 calendars and seven zones:

- day periods are ordered and contiguous;
- civil days round-trip;
- months tile the year;
- calendar conversion preserves the date;
- week periods are correct;
- transitions change the offset.

## Native Temporal migration checklist

Before replacing the polyfill with native Temporal:

1. Run the conformance suite against the native engine on every target runtime (browsers included, not only Node).
2. Compare chinese and dangi results over the supported range. The polyfill uses `Intl` data, and native engines may not (see `calendar-systems.md`).
3. Verify formatting consistency, because native Temporal and `Intl` may disagree for chinese and dangi.
4. Verify supported calendar systems and date ranges.
5. Swap the engine implementation only (`src/temporal/*-engine.ts`). Core, features, models and adapters do not change.
6. Confirm with a consumer build that `temporal-polyfill` is absent. `pnpm verify:packages` already proves that a custom engine (`tests/package-consumer/fixtures/stub-engine.ts`) produces a bundle without any polyfill code (10.3 kB gzip vs about 31 kB).
