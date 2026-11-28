# @day-kit/core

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
