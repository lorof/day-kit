import type { DayCell } from '@day-kit/core'
import type { ReactNode } from 'react'
import { cn } from '../utils/cn'

/** The day in each secondary calendar, small; with the month name on its first day. */
export function SecondaryDates(props: {
  readonly day: DayCell
  readonly className?: string
}): ReactNode {
  if (props.day.secondary.length === 0) return null
  return (
    <span className={cn('flex flex-col text-[10px] leading-tight opacity-60', props.className)}>
      {props.day.secondary.map((date) => (
        <span key={date.calendarSystem} title={date.fullLabel} className="whitespace-nowrap">
          {date.isFirstDayOfMonth ? `${date.label} ${date.monthLabel}` : date.label}
        </span>
      ))}
    </span>
  )
}
