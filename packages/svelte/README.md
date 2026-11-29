# @day-kit/svelte

Svelte 5 bindings for [`@day-kit/core`](https://github.com/lorof/day-kit/tree/main/packages/core#readme).

```sh
npm install @day-kit/core @day-kit/svelte
```

<!-- example: examples/svelte-date-picker/src/date-picker.svelte -->

```svelte
<script lang="ts">
  import { monthViewFeature } from '@day-kit/core'
  import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
  import { createSvelteCalendar } from '@day-kit/svelte'

  // Module scope in a real app: the engine and the feature list must be stable.
  const dateEngine = createGregorianDateEngine()
  const features = [monthViewFeature] as const

  let { timeZone, onchange }: { timeZone: string; onchange: (date: Date | null) => void } = $props()

  // A getter keeps the options reactive (here: the timeZone prop).
  const calendar = createSvelteCalendar(() => ({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone,
    selectionMode: 'single',
    onSelectionChange: (date: Date | null) => {
      onchange(date)
    },
  }))
  const month = $derived(calendar.getMonthModel())
</script>

<div>
  <div class="toolbar">
    <h2>{month.label}</h2>
    <button type="button" aria-label="Previous month" onclick={calendar.previous}>‹</button>
    <button type="button" aria-label="Next month" onclick={calendar.next}>›</button>
  </div>
  <div class="weekdays">
    {#each month.weekdays as weekday (weekday.weekday)}
      <div>{weekday.shortLabel}</div>
    {/each}
  </div>
  <div class="days">
    {#each month.weeks as week (week.id)}
      {#each week.days as day (day.id)}
        <button
          type="button"
          disabled={day.isDisabled}
          aria-label={day.fullLabel}
          aria-pressed={day.isSelected}
          data-today={day.isToday || undefined}
          data-outside={day.isOutsideMonth || undefined}
          onclick={day.select}
        >
          {day.label}
        </button>
      {/each}
    {/each}
  </div>
</div>
```

- `createSvelteCalendar(options)` accepts a plain object or a getter. Use a getter for options that come
  from props or state (`() => ({ locale, timeZone, … })`). Every method call on the returned calendar is
  reactive, so templates and `$derived` values update when the state or the options change.
- `fromCalendar(calendar, selector, isEqual?)` returns `{ current }`, which changes only when the
  selected slice of state changes.
- `createRowLaneLimit()` measures how many event lanes fit a row (a month week) from the rendered bars:
  no pixel constants. Put `data-lane` on bars and `data-lane-more` on "+N more":

  ```svelte
  <script lang="ts">
    const lanes = createRowLaneLimit()
    const layout = $derived(calendar.getRowEventLayout({ days: week.days, maxLanes: lanes.current }))
  </script>

  <div use:lanes.observe>…</div>
  ```

- State can be uncontrolled, fully controlled (`state` + `onStateChange`) or controlled per slice.
- SSR: pass `timeZone` and a fixed `clock` (or `initialState.date`) for hydration-stable output.
- All `@day-kit/*` packages share one version: use the same version of `@day-kit/core` and
  `@day-kit/svelte`.

Full documentation: the [repository README](https://github.com/lorof/day-kit#readme) and
[docs/](https://github.com/lorof/day-kit/tree/main/docs).

MIT
