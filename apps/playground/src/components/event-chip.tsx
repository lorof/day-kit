import type { EventModel } from '@day-kit/core'
import type { ReactNode } from 'react'
import { cn } from '../utils/cn'
import { eventColorClasses, type PlaygroundEvent } from '../utils/playground-event'

interface EventChipProps {
  readonly event: EventModel<PlaygroundEvent>
  readonly label?: string | undefined
  readonly isSelected: boolean
  readonly continuesBefore?: boolean
  readonly continuesAfter?: boolean
  readonly className?: string
  /** Put the label on its own line (tall time-grid events). */
  readonly stacked?: boolean
}

/** Colored event label; the colour comes from the consumer's own event object (`original`). */
export function EventChip(props: EventChipProps): ReactNode {
  return (
    <div
      className={cn(
        'truncate rounded border-l-4 px-1.5 text-xs leading-5 font-medium select-none',
        eventColorClasses[props.event.original.color],
        props.continuesBefore && 'rounded-l-none',
        props.continuesAfter && 'rounded-r-none',
        props.isSelected && 'ring-2 ring-zinc-900 dark:ring-white',
        props.className,
      )}
    >
      {props.label === undefined ? null : (
        <span className={cn('me-1 opacity-70', props.stacked && 'block')}>{props.label}</span>
      )}
      {props.event.original.title}
    </div>
  )
}
