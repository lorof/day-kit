<script lang="ts">
  import type { CalendarCoreState } from '@day-kit/core'
  import { createSvelteCalendar } from '../src/index'
  import { clock, dateEngine, features, march } from './fixtures'

  let { onChange }: { onChange: () => void } = $props()
  let state = $state.raw<CalendarCoreState<'month' | 'week'>>({ date: march, view: 'month' })

  const calendar = createSvelteCalendar(() => ({
    dateEngine,
    features,
    clock,
    state,
    onStateChange: (next: CalendarCoreState<'month' | 'week'>) => {
      onChange()
      state = { date: next.date, view: next.view }
    },
  }))
</script>

<h2>{calendar.getMonthModel().label}</h2>
<button type="button" onclick={calendar.next}>next</button>
<button
  type="button"
  onclick={() => {
    state = { date: new Date('2025-01-10T00:00:00Z'), view: 'month' }
  }}>jump</button
>
