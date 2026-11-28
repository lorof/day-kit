<script setup lang="ts">
import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/vue'
import { computed } from 'vue'

// Module scope in a real app: the engine and the feature list must be stable.
const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

const props = defineProps<{ timeZone: string }>()
const emit = defineEmits<{ change: [date: Date | null] }>()

// A getter keeps the options reactive (here: the timeZone prop).
const calendar = useCalendar(() => ({
  dateEngine,
  features,
  locale: 'en-US',
  timeZone: props.timeZone,
  selectionMode: 'single',
  onSelectionChange: (date: Date | null) => {
    emit('change', date)
  },
}))
const month = computed(() => calendar.getMonthModel())
</script>

<template>
  <div>
    <div class="toolbar">
      <h2>{{ month.label }}</h2>
      <button type="button" aria-label="Previous month" @click="calendar.previous">‹</button>
      <button type="button" aria-label="Next month" @click="calendar.next">›</button>
    </div>
    <div class="weekdays">
      <div v-for="weekday in month.weekdays" :key="weekday.weekday">{{ weekday.shortLabel }}</div>
    </div>
    <div class="days">
      <template v-for="week in month.weeks" :key="week.id">
        <button
          v-for="day in week.days"
          :key="day.id"
          type="button"
          :disabled="day.isDisabled"
          :aria-label="day.fullLabel"
          :aria-pressed="day.isSelected"
          :data-today="day.isToday || undefined"
          :data-outside="day.isOutsideMonth || undefined"
          @click="day.select"
        >
          {{ day.label }}
        </button>
      </template>
    </div>
  </div>
</template>
