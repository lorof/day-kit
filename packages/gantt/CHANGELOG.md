# @day-kit/gantt

## 1.8.0

### Minor Changes

- 26d0197: As many events as fit the cell, with no pixel constants. `getRowEventLayout({ days, maxLanes })` takes
  a lane limit per row, which replaces `maxEventLanes` for that call. The adapters measure the limit from
  the rendered row: `useRowLaneLimit(rowRef)` in React and Vue, and `createRowLaneLimit()` with
  `use:lanes.observe` in Svelte. Mark event bars with `data-lane` and "+N more" with `data-lane-more`. It
  is like FullCalendar's `dayMaxEvents: true`, and the core stays free of DOM.

### Patch Changes

- Updated dependencies [26d0197]
  - @day-kit/core@1.8.0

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

- Updated dependencies [8777566]
  - @day-kit/core@1.7.0
