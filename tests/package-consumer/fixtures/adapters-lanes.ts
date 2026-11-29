// Positive control: the lane limit of every adapter, with its DOM measuring code.
import { useRowLaneLimit } from '@day-kit/react'
import { createRowLaneLimit } from '@day-kit/svelte'
import { useRowLaneLimit as useVueRowLaneLimit } from '@day-kit/vue'

export const lanes = [useRowLaneLimit, useVueRowLaneLimit, createRowLaneLimit] as const
