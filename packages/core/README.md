# @day-kit/core

Headless, framework-agnostic calendar engine: views, date selection, events, time grids, event layout and
interactions in 16 calendar systems. Native `Date` in, native `Date` out.

```sh
npm install @day-kit/core
```

<!-- example: examples/src/core-quick-start.ts -->

```ts
import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

// Or createTemporalDateEngine() from '@day-kit/core/temporal' for all 16 calendar systems.
const dateEngine = createGregorianDateEngine()

export const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature],
  locale: 'de-DE',
  timeZone: 'Europe/Berlin',
  selectionMode: 'range',
})

/** Plain data: weeks of day cells with labels, flags and `select()`. */
export function render(): string[][] {
  return calendar
    .getMonthModel()
    .weeks.map((week) => week.days.map((day) => (day.isInRange ? `[${day.label}]` : day.label)))
}

// Any UI layer: re-render on changes.
export const unsubscribe = calendar.subscribe(() => {
  render()
})
```

| Entrypoint                         | Contents                                               |
| ---------------------------------- | ------------------------------------------------------ |
| `@day-kit/core`                    | `createCalendar`, `defineFeature`, all features, types |
| `@day-kit/core/temporal-gregorian` | `createGregorianDateEngine()`: `gregory` and `iso8601` |
| `@day-kit/core/temporal`           | `createTemporalDateEngine()`: all 16 calendar systems  |

ESM only, `sideEffects: false`: features you do not import are not bundled. For React, use
[`@day-kit/react`](https://github.com/lorof/day-kit/tree/main/packages/react#readme). Full documentation: the [repository README](https://github.com/lorof/day-kit#readme) and
[docs/](https://github.com/lorof/day-kit/tree/main/docs).

MIT
