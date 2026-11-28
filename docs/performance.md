# Performance and bundle size

> Status: **implemented**. No benchmark suite exists (user decision, see the implementation plan):
> this page records measured bundle sizes and the performance properties that tests verify.

## Measured consumer bundles

The bundles were built by `pnpm verify:packages`:

- the packages are packed with `pnpm pack` and installed from tarballs with npm in a fresh project;
- each fixture is bundled with rolldown 1.3.4 with minification, on Node 26.12.1, 2026-11-28.

Each fixture is built twice: as shipped (polyfill bundled), and with `temporal-polyfill` marked external,
which leaves the library's own code (core, features and the engine adapter).

| Fixture         | What it imports                                                             | Total min / gzip | Library only min / gzip | Polyfill (gzip)     |
| --------------- | --------------------------------------------------------------------------- | ---------------- | ----------------------- | ------------------- |
| `picker`        | `createCalendar`, `monthViewFeature`, single selection, Gregorian engine    | 96.6 / 31.0 kB   | 40.9 / 12.9 kB          | 18.1 kB (Gregorian) |
| `scheduler`     | day + week views, time grid, events, layout, interactions, Gregorian engine | 115.0 / 36.7 kB  | 59.2 / 18.6 kB          | 18.0 kB (Gregorian) |
| `international` | month view, full engine with all 16 calendar systems                        | 105.9 / 34.7 kB  | 40.9 / 12.9 kB          | 21.8 kB (full)      |
| `stub-engine`   | core + month view with a custom `DateEngine` (no Temporal engine)           | 32.2 / 10.3 kB   | 32.2 / 10.3 kB          | **none**            |

Reading the table:

- The polyfill is the largest part (18 kB gzip for Gregorian, 22 kB for all calendars).
- Library code for a date picker is 12.9 kB gzip. Of that, about 10.3 kB is core with the month view and selection (the stub-engine row), and about 2.6 kB is the Temporal engine adapter. Secondary calendars and day adjustments are part of core and cost about 0.7 kB of it.
- The scheduler features (time grid, events, layout, interactions, day and week views) add about 5.7 kB gzip (including interaction sessions).
- Supporting all 16 calendars instead of Gregorian only costs about 3.7 kB gzip. It is the same library code with a larger polyfill entrypoint.

## Verified bundle contents

`verify-packages.mjs` fails the run unless all of the following hold:

- **The minimal picker** contains none of the time-grid, layout, interaction or event code, none of the other five views, and no non-Gregorian calendar data.
- **The scheduler** contains the scheduler code (a positive control for the markers).
- **The international bundle** contains every calendar system.
- **The stub-engine bundle** contains no temporal-polyfill code. This is the build-level proof that replacing the engine removes the polyfill from the bundle. It was mutation-checked: importing the Temporal engine into the fixture fails the run.
- **`@day-kit/react`** imports `react` as an external and does not bundle it.

Markers are string constants that survive minification (feature names, polyfill error messages, Japanese era data).

**Conclusion ([tree-shaking](design-decisions.md#tree-shaking)):** a single `@day-kit/core` entry with `sideEffects: false` tree-shakes features
and views correctly, so no feature subpath entrypoints are needed.

## Performance properties verified by tests

These are behavioural guarantees, not timings:

- **Memoized models are reused** until a dependency changes: the same object is returned (`month-view.test.ts`).
- **Recomputation is layered:**
  - a locale change recomputes labels but reuses the structural grid (`fields` objects are identical);
  - selection changes do not rebuild the grid.
- **Event normalization** depends only on `events`, the accessors and the time zone. Calendar-system, locale, navigation and selection changes return the same `getEvents()` array.
- **Snapshots** are referentially stable until a commit, so `useSyncExternalStore` re-renders only on real changes. `useCalendarState` re-renders only when the selected slice changes (React tests).
- **Intl formatters** are cached per locale, calendar, time zone and options.

The playground devtools ("model" tab) can measure cold versus memoized model generation for every view in the current browser.

## Input contract

Pass stable references for `features`, `events`, accessors, `isDateDisabled` and `eventOrder`. They are
compared by reference: a new `events` array on every render re-normalizes the events.
