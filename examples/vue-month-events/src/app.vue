<script setup lang="ts">
import type { CalendarItem } from './calendar'
import MonthEvents from './month-events.vue'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const titles = ['Standup', 'Review', 'Lunch', 'Planning', 'Deploy', 'Call', 'Gym', 'Reading']

function day(offset: number): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return date
}

// Busy days and quiet days, plus a few multi-day items.
const events: CalendarItem[] = Array.from({ length: 110 }, (_, index) => {
  const offset = ((index * 11) % 31) - 15
  const length = index % 13 === 0 ? 3 : 1
  return {
    id: `item-${String(index)}`,
    title: titles[index % titles.length] ?? 'Item',
    start: day(offset),
    end: day(offset + length),
    allDay: true,
  }
})
</script>

<template>
  <p class="note">
    Resize the window: each day shows as many events as fit, the rest under "+N more".
  </p>
  <MonthEvents :events="events" :time-zone="timeZone" />
</template>
