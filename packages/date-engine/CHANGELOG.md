# @day-kit/date-engine

## 1.8.0

### Minor Changes

- 26d0197: As many events as fit the cell, with no pixel constants. `getRowEventLayout({ days, maxLanes })` takes
  a lane limit per row, which replaces `maxEventLanes` for that call. The adapters measure the limit from
  the rendered row: `useRowLaneLimit(rowRef)` in React and Vue, and `createRowLaneLimit()` with
  `use:lanes.observe` in Svelte. Mark event bars with `data-lane` and "+N more" with `data-lane-more`. It
  is like FullCalendar's `dayMaxEvents: true`, and the core stays free of DOM.

## 1.7.0

No changes in this release.

## 1.6.0

No changes in this release.

## 1.5.0

No changes in this release.

## 1.4.0

No changes in this release.

## 1.3.0

No changes in this release.

## 1.2.0

No changes in this release.

## 1.1.0

No changes in this release.

## 1.0.1

### Patch Changes

- No code changes. Released to keep every `@day-kit/*` package on the same version: from now on all
  packages are versioned in lockstep (one Changesets fixed group).

## 1.0.0

### Major Changes

- 4df8205: Initial release: headless calendar core with 16 calendar systems, views (day, week, month, month picker,
  year, years), date selection, events, DST-aware time grids, event layout, event interactions with
  framework-agnostic sessions, and React bindings.
