// The adapters without the lane limit: its DOM measuring code must be tree-shaken away.
import { useCalendar } from '@day-kit/react'
import { createSvelteCalendar } from '@day-kit/svelte'
import { useCalendar as useVueCalendar } from '@day-kit/vue'

export const adapters = [useCalendar, useVueCalendar, createSvelteCalendar] as const
