<script lang="ts">
  import { createSvelteCalendar, fromCalendar } from '../src/index'
  import { clock, dateEngine, features, march } from './fixtures'

  let { onRender }: { onRender: (view: string) => void } = $props()
  const calendar = createSvelteCalendar({ dateEngine, features, clock, initialState: { date: march } })
  const view = fromCalendar(calendar, (state) => state.view)

  $effect(() => {
    onRender(view.current)
  })
</script>

<p>{view.current}</p>
<button type="button" onclick={calendar.next}>next</button>
<button type="button" onclick={() => calendar.setView('week')}>week</button>
