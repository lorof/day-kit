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
