<script lang="ts">
  import { createSvelteCalendar } from '../src/index'
  import { clock, dateEngine, features, march } from './fixtures'

  let {
    locale = 'en-US',
    timeZone = 'UTC',
    onDateChange,
  }: { locale?: string; timeZone?: string; onDateChange?: (date: Date) => void } = $props()

  // A getter: the props are read where the calendar is used, so they stay reactive.
  const calendar = createSvelteCalendar(() => ({
    dateEngine,
    features,
    clock,
    locale,
    timeZone,
    initialState: { date: march },
    onDateChange,
  }))
</script>

<h2>{calendar.getMonthModel().label}</h2>
<time>{calendar.getDate().toISOString()}</time>
<button type="button" onclick={calendar.next}>next</button>
