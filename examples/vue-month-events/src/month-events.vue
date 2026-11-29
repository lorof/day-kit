<script lang="ts">
import type { Calendar, CalendarParams } from '@day-kit/core'
import type { features } from './calendar'

export type MonthCalendar = Calendar<typeof features, CalendarParams<'none'>>
</script>

<script setup lang="ts">
import { useCalendar } from '@day-kit/vue'
import { dateEngine, features as calendarFeatures, type CalendarItem } from './calendar'
import MonthWeek from './month-week.vue'

const props = defineProps<{ events: readonly CalendarItem[]; timeZone: string }>()

const calendar = useCalendar(() => ({
  dateEngine,
  features: calendarFeatures,
  locale: 'en-US',
  timeZone: props.timeZone,
  events: props.events,
}))
</script>

<template>
  <div class="month">
    <div class="toolbar">
      <h2>{{ calendar.getMonthModel().label }}</h2>
      <button type="button" @click="calendar.today()">Today</button>
      <button type="button" aria-label="Previous month" @click="calendar.previous()">‹</button>
      <button type="button" aria-label="Next month" @click="calendar.next()">›</button>
    </div>
    <div class="weekdays">
      <div v-for="weekday in calendar.getMonthModel().weekdays" :key="weekday.weekday">
        {{ weekday.shortLabel }}
      </div>
    </div>
    <!-- Weeks share the height equally: the height decides how many events fit, not the events. -->
    <div
      class="weeks"
      :style="{
        gridTemplateRows: `repeat(${calendar.getMonthModel().weeks.length}, minmax(0, 1fr))`,
      }"
    >
      <MonthWeek
        v-for="week in calendar.getMonthModel().weeks"
        :key="week.id"
        :calendar="calendar"
        :week="week"
      />
    </div>
  </div>
</template>
