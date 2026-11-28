# @day-kit/gantt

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
