# @day-kit/vue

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

### Patch Changes

- Updated dependencies [8777566]
  - @day-kit/core@1.7.0

## 1.6.0

### Patch Changes

- Updated dependencies [915f7e1]
  - @day-kit/core@1.6.0

## 1.5.0

### Patch Changes

- Updated dependencies [dd57c0d]
  - @day-kit/core@1.5.0

## 1.4.0

### Patch Changes

- Updated dependencies [313f2af]
  - @day-kit/core@1.4.0

## 1.3.0

### Patch Changes

- @day-kit/core@1.3.0

## 1.2.0

### Patch Changes

- Updated dependencies [7639c9f]
  - @day-kit/core@1.2.0

## 1.1.0

### Minor Changes

- 12859f9: Add `@day-kit/vue`: Vue 3 bindings with `useCalendar(options)` (a plain object, a ref or a getter) and
  `useCalendarState(calendar, selector)`. Every method call on the returned calendar is tracked, so
  templates and `computed` values update when the calendar state or the options change.

### Patch Changes

- @day-kit/core@1.1.0
