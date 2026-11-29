<script setup lang="ts">
import type { WeekRow } from '@day-kit/core'
import { useRowLaneLimit } from '@day-kit/vue'
import { computed, ref, useTemplateRef } from 'vue'
import type { MonthCalendar } from './month-events.vue'

const props = defineProps<{ calendar: MonthCalendar; week: WeekRow }>()

// As many lanes as fit this week's height, measured from the rendered events (data-lane) and
// "+N more" (data-lane-more). The sizes live in CSS only.
const row = useTemplateRef<HTMLElement>('row')
const lanes = useRowLaneLimit(row)
const layout = computed(() =>
  props.calendar.getRowEventLayout({ days: props.week.days, maxLanes: lanes.value }),
)
const openDay = ref<number | null>(null)
</script>

<template>
  <div
    ref="row"
    class="week"
    :style="{ gridTemplateRows: `auto repeat(${layout.laneCount}, auto) minmax(0, 1fr)` }"
  >
    <!-- The day's background spans every row; its number sits in the first (auto) row. -->
    <template v-for="(day, column) in week.days" :key="day.id">
      <div
        class="day"
        :data-outside="day.isOutsideMonth || undefined"
        :style="{ gridColumn: column + 1 }"
      />
      <div
        class="day-number"
        :data-outside="day.isOutsideMonth || undefined"
        :data-today="day.isToday || undefined"
        :style="{ gridColumn: column + 1 }"
      >
        <span>{{ day.label }}</span>
      </div>
    </template>
    <div
      v-for="placement in layout.placements.filter((item) => !item.isHidden)"
      :key="placement.segment.id"
      class="event"
      :data-lane="placement.lane"
      :style="{
        gridColumn: `${placement.startColumn + 1} / span ${placement.columnSpan}`,
        gridRow: placement.lane + 2,
      }"
    >
      {{ placement.segment.event.original.title }}
    </div>
    <template v-for="(hidden, column) in layout.hiddenByDay" :key="column">
      <div
        v-if="hidden.length > 0"
        class="more-cell"
        :data-open="openDay === column || undefined"
        :style="{ gridColumn: column + 1, gridRow: layout.laneCount + 2 }"
      >
        <button
          type="button"
          class="more"
          data-lane-more
          @click="openDay = openDay === column ? null : column"
        >
          +{{ hidden.length }} more
        </button>
        <div v-if="openDay === column" class="popover" :data-end="column > 3 || undefined">
          <strong>{{ week.days[column]?.fullLabel }}</strong>
          <div v-for="segment in hidden" :key="segment.id" class="event">
            {{ segment.event.original.title }}
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
