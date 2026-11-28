---
'@day-kit/core': minor
---

`calendarSystem` accepts `{ calendarSystem, dayAdjustment }`, the same shape as the entries of
`secondaryCalendars`. The adjustment shifts the calendar's dates by whole days (for example Hijri months
that begin by moon sighting): months, grids, navigation, today and labels follow, while civil days,
selection, events and time grids stay on the same Dates and weekdays.
