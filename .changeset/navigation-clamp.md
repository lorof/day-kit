---
'@day-kit/core': patch
---

Fix navigation that reported it could move but did nothing. With several months (`numberOfMonths`) and a
`minDate`/`maxDate` inside the visible period, `canNavigatePrevious()`/`canNavigateNext()` returned `true`
while `previous()`/`next()` clamped the anchor back into the same period. A step is now possible only
when it changes the visible period, and an impossible step leaves the anchor untouched.
