# Date semantics

> Status: **implemented** and normative: the implementation and its tests follow this page. Runnable examples
> are in [examples/](../examples/).

## 1. Native Date is an instant

A `Date` carries neither a calendar system nor a time zone. Every Date the library accepts or returns is
interpreted with the calendar's `calendarSystem` (default `gregory`) and `timeZone` (default `UTC`).
These are independent of `locale`:

- changing `locale` changes labels only;
- changing `calendarSystem` changes arithmetic, boundaries and labels, but not the time zone;
- changing `timeZone` never changes the calendar system.

Never use `date.getFullYear()`, `getMonth()` or `getDate()` to read calendar values. They use the host zone
and the Gregorian calendar. Use `calendar.getDateFields(date)` or the `fields` on models.

## 2. Civil days

| Direction                                   | Rule                                                                                                                                     |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Date to day                                 | the civil day that contains the instant in `timeZone`                                                                                    |
| Day to Date                                 | the start of that day in `timeZone` (first existing instant; 01:00 on midnight-gap days)                                                 |
| Skipped day (e.g. 2011-12-30, Pacific/Apia) | a cell exists with `isSkipped: true` and `isDisabled: true`; `date` = start of the next existing day; identity = `id`, never the instant |

## 3. Intervals

- Internally every period, event, segment and slot is half-open: `[start, end)`. The end of a period is the
  start of the next one. There are no `23:59:59.999` boundaries.
- Adjacent intervals do not overlap.
- **Date-range selection is inclusive in calendar days.** `{ start: Jun 1, end: Jun 3 }` selects three days.
  Both values are start-of-day Dates. Converting a selection to an interval gives `[start(Jun 1), start(Jun 4))`.
- Range lengths count calendar days (`diffDays`). A range across a 23 h DST day still counts that day as one.

## 4. Weekdays

Public weekday numbers use 0 = Sunday … 6 = Saturday (the same as `Date#getDay`) in every API:
`weekStartsOn`, `visibleWeekdays`, `weekendDays` and `fields.dayOfWeek`.

## 5. Week numbering

`weekNumbering: 'none' | 'iso' | 'locale'` (default `'none'`).

- `'iso'` gives ISO-8601 weeks computed on the ISO calendar. Values are labelled `{ system: 'iso', week, year }`.
- `'locale'` uses `weekStartsOn` and `minimalDaysInFirstWeek`, from the locale's week info or explicit options,
  applied to the _active calendar's_ year. Labelled `{ system: 'locale', … }`.
- `fields.weekOfYear` / `yearOfWeek` are the engine's calendar-specific values, which are `undefined` when the calendar has none (all non-ISO calendars today). Values are never invented.

## 6. Time zones and DST

- Wall-clock inputs (`'08:00'`) are resolved with `disambiguation` (default `'compatible'`).
- Elapsed time and wall-clock time are distinct. Day lengths of 23, 23.5, 24.5 and 25 h are normal.
  Slot and layout offsets are elapsed minutes from the grid start.
- Repeated local times produce two slots with distinct ids. Nonexistent local times produce no slot.

## 7. Switching

| Change          | Calendar state (anchor, day selections) | Month/year selections                                  | Consumer data (events, min/max)                                                                        |
| --------------- | --------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| calendar system | same instants                           | same anchor instant, reinterpreted in the new calendar | unchanged                                                                                              |
| time zone       | same civil day (ISO date), new zone     | same civil day of the anchor                           | unchanged instants; all-day days re-derived (see [all-day events](design-decisions.md#all-day-events)) |

## 8. All-day events

- Start: the civil day that contains `start`.
- Exclusive end: the day that starts exactly at `end`, otherwise the day after the one containing `end`.
- A missing end means one day.
- Never N × 24 h.

## 9. Ownership

- Input Dates are never mutated. Invalid Dates throw `InvalidDateError` (or are reported as event issues).
- Returned Dates are shared read-only snapshots. Mutating them cannot affect calendar state.

## 10. Supported range

The range is that of `Date`: ±8.64e15 ms. Operations that would leave it throw `DateRangeError`. Calendar
systems may have narrower verified ranges, documented in `calendar-systems.md` (for chinese and dangi, data
depends on runtime ICU).
