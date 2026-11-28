---
'@day-kit/core': minor
---

Add `getMonthModelAt(origin, offset)` and `getMonthOffset(origin, date)` to the month view: random access
to any month without changing the state, for virtualized and infinitely scrolling month lists. The model
cache is now bounded (least recently used entries are evicted beyond 2048), so long scrolling no longer
keeps every model in memory.
