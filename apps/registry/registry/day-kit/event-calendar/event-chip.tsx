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
    // A flex gap (not a margin on the time) keeps time and title apart in both directions, also
    // when a Latin title sits inside a right-to-left calendar.
    <div
      className={cn(
        'flex min-w-0 gap-1 overflow-hidden rounded-md border-s-[3px] px-1.5 text-xs leading-5 font-medium',
        props.stacked ? 'flex-col gap-0' : 'items-baseline',
        eventColors[props.color ?? 'blue'],
        props.continuesBefore && 'rounded-s-none',
        props.continuesAfter && 'rounded-e-none',
        props.className,
      )}
    >
      {props.time === undefined ? null : <span className="shrink-0 opacity-70">{props.time}</span>}
      <span className={cn('min-w-0', !props.stacked && 'truncate')}>{props.title}</span>
    </div>
  )
}
