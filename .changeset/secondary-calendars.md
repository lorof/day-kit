---
'@day-kit/core': minor
---

Add `secondaryCalendars`: show the same day in other calendar systems next to the primary one. Day cells
get `secondary` (fields and localized labels per calendar, in option order) and month models
`secondaryLabels`. Each calendar can have its own locale and a whole-day `dayAdjustment` (for example for
Hijri months that begin by moon sighting). Display only; any supported calendar system works.
