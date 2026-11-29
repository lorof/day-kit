# @day-kit/core

## 1.8.0

### Minor Changes

- 26d0197: As many events as fit the cell, with no pixel constants. `getRowEventLayout({ days, maxLanes })` takes
  a lane limit per row, which replaces `maxEventLanes` for that call. The adapters measure the limit from
  the rendered row: `useRowLaneLimit(rowRef)` in React and Vue, and `createRowLaneLimit()` with
  `use:lanes.observe` in Svelte. Mark event bars with `data-lane` and "+N more" with `data-lane-more`. It
  is like FullCalendar's `dayMaxEvents: true`, and the core stays free of DOM.

### Patch Changes

- Updated dependencies [26d0197]
  - @day-kit/date-engine@1.8.0

## 1.7.0

### Minor Changes

- 8777566: New package `@day-kit/gantt`: `ganttFeature(events)` on top of the timeline. It adds task trees with
  rolled-up parents and collapsing, FS/SS/FF/SF dependencies with lag, validation, the critical path,
  dependency violations, cascading reschedules as proposals (`planCascade`) and dependency links. It
  also ships the pure arrow utilities `dependencyPath` (SVG) and `dependencyPoints` (canvas), both
  with right-to-left mirroring.

  Core re-exports `instantFromDate`, `dateFromInstant` and the `Instant` type for custom features
  that call `context.engine`.

### Patch Changes

- @day-kit/date-engine@1.7.0

## 1.6.0

### Minor Changes

- 915f7e1: Add `timelineFeature` and `timelineLayoutFeature(events)`: a horizontal time axis (view `timeline`) for
  Gantt charts, resource schedules and timelines. Hour, day, week and month scales in any calendar system,
  an axis in civil days (months as wide as their days, DST days one day wide), header bands for the primary
  and secondary calendars, exact position/date conversion, and bars with lanes per row.

### Patch Changes

- @day-kit/date-engine@1.6.0

## 1.5.0

### Minor Changes

- dd57c0d: `calendarSystem` accepts `{ calendarSystem, dayAdjustment }`, the same shape as the entries of
  `secondaryCalendars`. The adjustment shifts the calendar's dates by whole days (for example Hijri months
  that begin by moon sighting): months, grids, navigation, today and labels follow, while civil days,
  selection, events and time grids stay on the same Dates and weekdays.

### Patch Changes

- @day-kit/date-engine@1.5.0

## 1.4.0

### Minor Changes

- 313f2af: Add `secondaryCalendars`: show the same day in other calendar systems next to the primary one. Day cells
  get `secondary` (fields and localized labels per calendar, in option order) and month models
  `secondaryLabels`. Each calendar can have its own locale and a whole-day `dayAdjustment` (for example for
  Hijri months that begin by moon sighting). Display only; any supported calendar system works.

### Patch Changes

- @day-kit/date-engine@1.4.0

## 1.3.0

### Patch Changes

- @day-kit/date-engine@1.3.0

## 1.2.0

### Minor Changes

- 7639c9f: Add `getMonthModelAt(origin, offset)` and `getMonthOffset(origin, date)` to the month view: random access
  to any month without changing the state, for virtualized and infinitely scrolling month lists. The model
  cache is now bounded (least recently used entries are evicted beyond 2048), so long scrolling no longer
  keeps every model in memory.

### Patch Changes

- @day-kit/date-engine@1.2.0

## 1.1.0

### Patch Changes

- @day-kit/date-engine@1.1.0

## 1.0.1

### Patch Changes

- 047ea0b: Fix navigation that reported it could move but did nothing. With several months (`numberOfMonths`) and a
  `minDate`/`maxDate` inside the visible period, `canNavigatePrevious()`/`canNavigateNext()` returned `true`
  while `previous()`/`next()` clamped the anchor back into the same period. A step is now possible only
  when it changes the visible period, and an impossible step leaves the anchor untouched.

## 1.0.0

### Major Changes

- 4df8205: Initial release: headless calendar core with 16 calendar systems, views (day, week, month, month picker,
  year, years), date selection, events, DST-aware time grids, event layout, event interactions with
  framework-agnostic sessions, and React bindings.

### Patch Changes

- Updated dependencies [4df8205]
  - @day-kit/date-engine@1.0.0
