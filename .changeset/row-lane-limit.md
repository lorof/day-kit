---
'@day-kit/date-engine': minor
'@day-kit/core': minor
'@day-kit/react': minor
'@day-kit/vue': minor
'@day-kit/svelte': minor
'@day-kit/gantt': minor
---

As many events as fit the cell, with no pixel constants. `getRowEventLayout({ days, maxLanes })` takes
a lane limit per row, which replaces `maxEventLanes` for that call. The adapters measure the limit from
the rendered row: `useRowLaneLimit(rowRef)` in React and Vue, and `createRowLaneLimit()` with
`use:lanes.observe` in Svelte. Mark event bars with `data-lane` and "+N more" with `data-lane-more`. It
is like FullCalendar's `dayMaxEvents: true`, and the core stays free of DOM.
