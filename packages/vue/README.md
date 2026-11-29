# @day-kit/vue

Vue 3 bindings for [`@day-kit/core`](https://github.com/lorof/day-kit/tree/main/packages/core#readme).

```sh
npm install @day-kit/core @day-kit/vue
```

<!-- example: examples/vue-date-picker/src/date-picker.vue -->

```vue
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
```

- `useCalendar(options)` accepts a plain object, a ref or a getter. Use a getter or a ref for options
  that change (props, refs). Every method call on the returned calendar is tracked, so templates and
  `computed` values update when the state or the options change.
- State can be uncontrolled, fully controlled (`state` + `onStateChange`) or controlled per slice.
- `useCalendarState(calendar, selector, isEqual?)` returns a readonly ref that changes only when the
  selected value changes.
- `useRowLaneLimit(rowRef)` returns how many event lanes fit a row (a month week), measured from the
  rendered bars: no pixel constants. Put `data-lane` on bars and `data-lane-more` on "+N more":

  ```ts
  const lanes = useRowLaneLimit(useTemplateRef('row'))
  const layout = computed(() =>
    calendar.getRowEventLayout({ days: week.days, maxLanes: lanes.value }),
  )
  ```

- SSR: pass `timeZone` and a fixed `clock` (or `initialState.date`) for hydration-stable output.
- All `@day-kit/*` packages share one version: use the same version of `@day-kit/core` and
  `@day-kit/vue`.

Full documentation: the [repository README](https://github.com/lorof/day-kit#readme) and
[docs/](https://github.com/lorof/day-kit/tree/main/docs).

MIT
