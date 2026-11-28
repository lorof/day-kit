# Calendar systems

> Status: **implemented**. Every view runs in all 16 calendar systems (parameterized tests); view behaviour is in
> [public-api.md](public-api.md#views).

## Supported identifiers

The capability API reports support; nothing is hardcoded. `engine.getSupportedCalendarSystems()` probes the
backend when first called.

| Identifier         | Full engine | Gregorian engine | Months per year | Eras (`era`)                               | Notes                                                      |
| ------------------ | ----------- | ---------------- | --------------- | ------------------------------------------ | ---------------------------------------------------------- |
| `iso8601`          | ✓           | ✓                | 12              | —                                          | the only calendar with `weekOfYear` / `yearOfWeek`         |
| `gregory`          | ✓           | ✓                | 12              | `ce`, `bce`                                | default calendar system of the library                     |
| `buddhist`         | ✓           | —                | 12              | `be`                                       | year = CE + 543                                            |
| `chinese`          | ✓           | —                | 12 or 13        | —                                          | leap months (`M06L`); data from runtime `Intl` (see below) |
| `coptic`           | ✓           | —                | 13              | `am`                                       | month 13 has 5 or 6 days                                   |
| `dangi`            | ✓           | —                | 12 or 13        | —                                          | Korean lunisolar; data from runtime `Intl`                 |
| `ethiopic`         | ✓           | —                | 13              | `am`, `aa`                                 |                                                            |
| `ethioaa`          | ✓           | —                | 13              | `aa`                                       | year = Amete Mihret + 5500                                 |
| `hebrew`           | ✓           | —                | 12 or 13        | `am`                                       | leap month Adar I = `M05L`; a year starts at Tishrei       |
| `indian`           | ✓           | —                | 12              | `shaka`                                    |                                                            |
| `islamic-civil`    | ✓           | —                | 12              | `ah`, `bh`                                 | tabular, Friday epoch                                      |
| `islamic-tbla`     | ✓           | —                | 12              | `ah`, `bh`                                 | tabular, Thursday epoch                                    |
| `islamic-umalqura` | ✓           | —                | 12              | `ah`, `bh`                                 | Saudi Umm al-Qura                                          |
| `japanese`         | ✓           | —                | 12              | `meiji` … `reiwa`; `ce`/`bce` before Meiji | eras change mid-year; `year` follows the Gregorian year    |
| `persian`          | ✓           | —                | 12              | `ap`                                       | year starts at Nowruz                                      |
| `roc`              | ✓           | —                | 12              | `roc`, `broc`                              | year = CE - 1911                                           |

An unsupported or unknown identifier throws `CalendarSystemNotSupportedError` with the engine name and the
supported list. There is never a Gregorian fallback.

## Month identity

Use `monthCode`, not `month`, when month identity matters. `month` is the ordinal within a year and shifts
in leap years: Hebrew Adar II is month 7 in a leap year and Adar is month 6 in a common year. Leap months
have their own codes (`M05L`, `M06L`).

**Leap-month arithmetic** (`overflow: 'constrain'`): adding one year to 1 Adar I 5784 (`M05L`) gives 1 Adar 5785 (`M06`), because 5785 has no Adar I.

## Week numbers

Only `iso8601` defines calendar-specific week numbers. For every other calendar, `fields.weekOfYear` is
`undefined`. Explicit ISO weeks are available for any date through `engine.getIsoWeek(date)`.
Locale-based week numbering is provided by core (`weekNumbering: 'locale'`).

## Known limitations

- **chinese and dangi depend on the runtime.** temporal-polyfill computes them from
  `Intl.DateTimeFormat`, so results follow the runtime's ICU data. Over 1900-2100, polyfill results matched
  `Intl` formatting on every day (Node 26.12, ICU 78.3). Native Temporal in the same runtime differed on
  447 days (chinese) and 120 days (dangi), including leap-month placement in 1917. All modern reference
  fixtures (2024-2025 new years, the 2025 leap month) agree across both backends.
- **islamic-umalqura formatting** has a known Chromium-on-Android `Intl` bug (temporal-polyfill README).
  Arithmetic is unaffected, and labels come from `Intl`.
- **Chromium lacks some `dateStyle` patterns.** Chromium 2026 (Chrome for Testing 1255) prints
  `new Intl.DateTimeFormat('he-IL', { calendar: 'hebrew', dateStyle: 'full' })` as "57870617 12:00 PM".
  Node formats it correctly. Calendar-date formatters detect time parts in a date-only format and switch
  to the equivalent component options (`full` = weekday + year + long month + day). If the components
  are broken too, they throw `FormattingNotSupportedError`. Found by driving the playground in Chromium.
- **Missing locale data is not detected.** Chromium resolves `uz` but has no Uzbek data and prints root
  patterns ("M01 Mon"); Node with full ICU prints "Yanvar dushanba". Labels follow the runtime's `Intl` data.
- **Formatting** requires `Intl` support for the calendar. If `Intl` resolves a different calendar, formatters
  throw `FormattingNotSupportedError` instead of showing another calendar's labels.

## Verification

All of the following run against each engine: the reference dates in
`packages/date-engine/tests/conformance/reference-data.ts`, month tiling and property-based tests for every
calendar, and formatting consistency checks. See [date-engine.md](date-engine.md).
