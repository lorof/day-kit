import type { MonthPickerViewModel, PeriodCell, YearsViewModel } from '@day-kit/core'
import type { ReactNode } from 'react'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { cn } from '../utils/cn'

function periodClassName(cell: PeriodCell): string {
  return cn(
    'flex flex-col items-start gap-0.5 rounded-lg border border-zinc-200 p-3 text-start hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900',
    cell.isCurrent && 'border-sky-500',
    (cell.isInRange || cell.isRangePreview) && 'bg-sky-50 dark:bg-sky-950/40',
    cell.isSelected && 'bg-sky-600 text-white hover:bg-sky-700 dark:bg-sky-500',
    cell.isDisabled && 'cursor-not-allowed opacity-40',
  )
}

/** All months of the calendar year (12 or 13). Click selects; double-click opens the month. */
export function MonthPickerView(props: {
  readonly calendar: PlaygroundCalendar
  readonly model: MonthPickerViewModel
}): ReactNode {
  const { calendar, model } = props
  return (
    <div
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
      dir={calendar.getLocalization().direction}
    >
      {model.months.map((month) => (
        <button
          key={month.id}
          type="button"
          className={periodClassName(month)}
          disabled={month.isDisabled}
          onClick={month.select}
          onDoubleClick={() => {
            month.goTo()
            calendar.setView('month')
          }}
        >
          <span className="font-medium">{month.label}</span>
          <span className="text-[11px] opacity-70">
            {month.monthCode} · {month.daysInMonth} days{month.isLeapMonth ? ' · leap month' : ''}
          </span>
        </button>
      ))}
    </div>
  )
}

/** A page of years with era spans (e.g. Heisei → Reiwa in 2019). */
export function YearsView(props: {
  readonly calendar: PlaygroundCalendar
  readonly model: YearsViewModel
}): ReactNode {
  const { calendar, model } = props
  return (
    <div
      className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
      dir={calendar.getLocalization().direction}
    >
      {model.years.map((year) => (
        <button
          key={year.id}
          type="button"
          className={periodClassName(year)}
          disabled={year.isDisabled}
          onClick={year.select}
          onDoubleClick={() => {
            year.goTo()
            calendar.setView('month-picker')
          }}
        >
          <span className="text-lg font-semibold">{year.label}</span>
          <span className="text-[11px] opacity-70">
            {year.eras.map((era) => `${era.era} ${String(era.eraYear)}`).join(' → ') ||
              `year ${String(year.year)}`}
            {' · '}
            {year.monthsInYear} months
          </span>
        </button>
      ))}
    </div>
  )
}
