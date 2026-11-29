<script lang="ts">
  import { createRowLaneLimit } from '../src/index'

  let { bars, more = false }: { bars: readonly (readonly [number, number])[]; more?: boolean } =
    $props()

  const lanes = createRowLaneLimit()
</script>

<div data-box="0 200" use:lanes.observe>
  <output>{String(lanes.current)}</output>
  {#each bars as [lane, top] (lane)}
    <div data-lane={lane} data-box="{top} 20"></div>
  {/each}
  {#if more}
    <div data-lane-more data-box="72 16"></div>
  {/if}
</div>
