<script lang="ts">
  import DatePicker from './date-picker.svelte'

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  let selected = $state<Date | null>(null)
</script>

<div style="max-width: 320px">
  <DatePicker {timeZone} onchange={(date) => (selected = date)} />
  <p class="note">
    Selected: {selected === null
      ? 'nothing'
      : selected.toLocaleDateString('en-US', { dateStyle: 'full' })}
  </p>
</div>
