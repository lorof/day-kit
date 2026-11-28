import type { DayCell, MonthModel } from '@day-kit/core'
import type { ReactNode } from 'react'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { SecondaryDates } from '../components/secondary-dates'
import { cn } from '../utils/cn'
import { isAwaitingRangeEnd } from '../utils/range-preview'

interface MonthGridProps {
  readonly calendar: PlaygroundCalendar
  readonly month: MonthModel
}

function dayClassName(day: DayCell): string {
  const isEndpoint = day.isRangeStart || day.isRangeEnd || (day.isSelected && !day.isInRange)
  const isActive = !day.isDisabled
  return cn(
    'flex aspect-square w-full items-center justify-center rounded-md text-sm tabular-nums',
    'hover:bg-zinc-100 dark:hover:bg-zinc-800',
    day.isWeekend && 'text-rose-600 dark:text-rose-400',
    day.isOutsideMonth && 'text-zinc-400 dark:text-zinc-500',
    isActive &&
      (day.isInRange || day.isRangePreview) &&
      'bg-sky-100 text-sky-900 hover:bg-sky-200 dark:bg-sky-900/40 dark:text-sky-100',
    isActive &&
      isEndpoint &&
      'bg-sky-600 font-semibold text-white hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400',
    day.isToday && 'font-bold ring-1 ring-sky-500 ring-inset',
    day.isDisabled &&
      'cursor-not-allowed text-zinc-300 line-through hover:bg-transparent dark:text-zinc-600 dark:hover:bg-transparent',
  )
}

/** Renders a month model with CSS grid. Every value comes from the model. */
export function MonthGrid(props: MonthGridProps): ReactNode {
  const { calendar, month } = props
  const { direction } = calendar.getLocalization()
  const isRange = isAwaitingRangeEnd(calendar)
  const showWeekNumbers = month.weeks.some((week) => week.weekNumber !== undefined)
  const columns = showWeekNumbers ? 'grid-cols-[2rem_repeat(7,minmax(0,1fr))]' : 'grid-cols-7'

  return (
    <div
      dir={direction}
      className={cn('grid gap-1', columns)}
      onMouseLeave={
        isRange
          ? () => {
              calendar.setRangePreview(null)
            }
          : undefined
      }
    >
      {showWeekNumbers ? <div className="text-center text-[11px] text-zinc-400">#</div> : null}
      {month.weekdays.map((weekday) => (
        <div
          key={weekday.weekday}
          title={weekday.longLabel}
          className={cn(
            'pb-1 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400',
            weekday.isWeekend && 'text-rose-500 dark:text-rose-500',
          )}
        >
          {weekday.shortLabel}
        </div>
      ))}
      {month.weeks.map((week) => [
        showWeekNumbers ? (
          <div
            key={`${week.id}/number`}
            className="flex items-center justify-center text-[11px] text-zinc-400"
            title={
              week.weekNumber
                ? `${week.weekNumber.system.toUpperCase()} week ${week.weekNumber.week} of ${week.weekNumber.year}`
                : undefined
            }
          >
            {week.weekNumber?.week}
          </div>
        ) : null,
        ...week.days.map((day) => (
          <button
            key={day.id}
            type="button"
            className={dayClassName(day)}
            title={
              day.isSkipped ? 'This day does not exist in the selected time zone' : day.fullLabel
            }
            disabled={day.isDisabled}
            onClick={day.select}
            onMouseEnter={
              isRange && !day.isDisabled
                ? () => {
                    calendar.setRangePreview(day.date)
                  }
                : undefined
            }
          >
            <span className="flex flex-col items-center">
              {day.label}
              <SecondaryDates day={day} className="items-center" />
            </span>
          </button>
        )),
      ])}
    </div>
  )
}
