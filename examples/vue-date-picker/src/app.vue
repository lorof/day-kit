<script setup lang="ts">
import { ref } from 'vue'
import DatePicker from './date-picker.vue'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const selected = ref<Date | null>(null)
</script>

<template>
  <div style="max-width: 320px">
    <DatePicker :time-zone="timeZone" @change="selected = $event" />
    <p class="note">
      Selected:
      {{
        selected === null ? 'nothing' : selected.toLocaleDateString('en-US', { dateStyle: 'full' })
      }}
    </p>
  </div>
</template>
