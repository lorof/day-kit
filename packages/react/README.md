# @day-kit/react

React 19 bindings for [`@day-kit/core`](https://github.com/lorof/day-kit/tree/main/packages/core#readme).

```sh
npm install @day-kit/core @day-kit/react
```

<!-- example: examples/src/date-picker.tsx -->

```tsx
import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

// Module scope: the engine and the feature list must be stable.
const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

export function DatePicker(props: { readonly onChange: (date: Date | null) => void }): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: 'America/New_York',
    selectionMode: 'single',
    onSelectionChange: props.onChange,
  })
  const month = calendar.getMonthModel()

  return (
    <div>
      <header>
        <button type="button" onClick={calendar.previous}>
          Previous
        </button>
        <h2>{month.label}</h2>
        <button type="button" onClick={calendar.next}>
          Next
        </button>
      </header>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {month.weekdays.map((weekday) => (
          <div key={weekday.weekday}>{weekday.shortLabel}</div>
        ))}
        {month.weeks.flatMap((week) =>
          week.days.map((day) => (
            <button
              key={day.id}
              type="button"
              disabled={day.isDisabled}
              aria-label={day.fullLabel}
              aria-pressed={day.isSelected}
              data-today={day.isToday || undefined}
              data-outside={day.isOutsideMonth || undefined}
              onClick={day.select}
            >
              {day.label}
            </button>
          )),
        )}
      </div>
    </div>
  )
}
```

- `useCalendar(options)` returns a stable calendar instance. The component re-renders when calendar state
  changes. Options are applied during render, and callbacks are never stale.
- State can be uncontrolled, fully controlled (`state` + `onStateChange`) or controlled per slice.
- `useCalendarState(calendar, selector, isEqual?)` re-renders only when the selected value changes.
- SSR: pass `timeZone` and a fixed `clock` (or `initialState.date`) for hydration-stable output.

Full documentation: the [repository README](https://github.com/lorof/day-kit#readme) and [docs/](https://github.com/lorof/day-kit/tree/main/docs).

MIT
