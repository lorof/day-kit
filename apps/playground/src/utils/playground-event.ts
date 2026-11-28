export type EventColor = 'sky' | 'emerald' | 'amber' | 'rose' | 'violet'

/** The playground's own event shape (not the library's conventional shape): accessors map it. */
export interface PlaygroundEvent {
  readonly id: string
  readonly title: string
  readonly startsAt: Date
  readonly endsAt: Date
  readonly allDay: boolean
  readonly color: EventColor
}

// Module-scope accessors keep references stable, so normalization stays memoized.
export const getEventId = (event: PlaygroundEvent): string => event.id
export const getEventStart = (event: PlaygroundEvent): Date => event.startsAt
export const getEventEnd = (event: PlaygroundEvent): Date => event.endsAt
export const getEventAllDay = (event: PlaygroundEvent): boolean => event.allDay

export const eventColorClasses: Readonly<Record<EventColor, string>> = {
  sky: 'border-sky-500 bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100',
  emerald:
    'border-emerald-500 bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
  amber: 'border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  rose: 'border-rose-500 bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100',
  violet: 'border-violet-500 bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100',
}
