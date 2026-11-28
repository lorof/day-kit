import type { DayCell } from '@day-kit/core'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** The day in each secondary calendar (`secondaryCalendars`); the month name on its first day. */
export function SecondaryDates(props: {
  readonly day: DayCell
  readonly className?: string
}): ReactNode {
  if (props.day.secondary.length === 0) return null
  return (
    <span
      className={cn(
        'text-muted-foreground flex flex-col text-[10px] leading-tight',
        props.className,
      )}
    >
      {props.day.secondary.map((date) => (
        <span key={date.calendarSystem} title={date.fullLabel} className="whitespace-nowrap">
          {date.isFirstDayOfMonth ? `${date.label} ${date.monthLabel}` : date.label}
        </span>
      ))}
    </span>
  )
}
