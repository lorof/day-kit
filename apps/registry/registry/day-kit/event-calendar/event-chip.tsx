import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import type { EventColor } from '@/registry/day-kit/event-calendar/use-event-calendar'

export const eventColors: Record<EventColor, string> = {
  blue: 'border-blue-500 bg-blue-500/15 text-blue-950 dark:text-blue-50',
  green: 'border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-50',
  amber: 'border-amber-500 bg-amber-500/20 text-amber-950 dark:text-amber-50',
  rose: 'border-rose-500 bg-rose-500/15 text-rose-950 dark:text-rose-50',
  violet: 'border-violet-500 bg-violet-500/15 text-violet-950 dark:text-violet-50',
}

/** How an event looks everywhere: month rows, the all-day row, the time grid and popovers. */
export function EventChip(props: {
  readonly title: string
  readonly color?: EventColor | undefined
  readonly time?: string | undefined
  readonly stacked?: boolean
  readonly continuesBefore?: boolean
  readonly continuesAfter?: boolean
  readonly className?: string
}): ReactNode {
  return (
    <div
      className={cn(
        'truncate rounded-md border-s-[3px] px-1.5 text-xs leading-5 font-medium',
        eventColors[props.color ?? 'blue'],
        props.continuesBefore && 'rounded-s-none',
        props.continuesAfter && 'rounded-e-none',
        props.className,
      )}
    >
      {props.time === undefined ? null : (
        <span className={cn('me-1 opacity-70', props.stacked && 'block')}>{props.time}</span>
      )}
      {props.title}
    </div>
  )
}
