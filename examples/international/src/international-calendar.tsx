import { monthViewFeature, type CalendarSystem } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

// The full engine: all 16 calendar systems, switchable at runtime.
const dateEngine = createTemporalDateEngine()
const features = [monthViewFeature] as const

export interface CalendarSetup {
  readonly label: string
  readonly calendarSystem: CalendarSystem
  readonly locale: string
  readonly timeZone: string
}

export const setups: readonly CalendarSetup[] = [
  { label: 'Hebrew', calendarSystem: 'hebrew', locale: 'he-IL', timeZone: 'Asia/Jerusalem' },
  {
    label: 'Islamic (Umm al-Qura)',
    calendarSystem: 'islamic-umalqura',
    locale: 'ar-SA',
    timeZone: 'Asia/Riyadh',
  },
  { label: 'Persian', calendarSystem: 'persian', locale: 'fa-IR', timeZone: 'Asia/Tehran' },
  { label: 'Japanese', calendarSystem: 'japanese', locale: 'ja-JP', timeZone: 'Asia/Tokyo' },
  { label: 'Gregorian', calendarSystem: 'gregory', locale: 'en-GB', timeZone: 'Europe/London' },
]

export function InternationalCalendar(props: { readonly setup: CalendarSetup }): ReactNode {
  const { calendarSystem, locale, timeZone } = props.setup
  const calendar = useCalendar({
    dateEngine,
    features,
    calendarSystem,
    locale,
    timeZone,
    selectionMode: 'single',
  })
  const month = calendar.getMonthModel()
  // Week start, weekend and direction come from the locale.
  const { direction } = calendar.getLocalization()

  return (
    <div dir={direction}>
      <div className="toolbar">
        <h2>{month.label}</h2>
        <button type="button" aria-label="Previous month" onClick={calendar.previous}>
          {direction === 'rtl' ? '›' : '‹'}
        </button>
        <button type="button" aria-label="Next month" onClick={calendar.next}>
          {direction === 'rtl' ? '‹' : '›'}
        </button>
      </div>
      <div className="weekdays">
        {month.weekdays.map((weekday) => (
          <div key={weekday.weekday} data-weekend={weekday.isWeekend || undefined}>
            {weekday.shortLabel}
          </div>
        ))}
      </div>
      <div className="days">
        {month.weeks.flatMap((week) =>
          week.days.map((day) => (
            <button
              key={day.id}
              type="button"
              aria-label={day.fullLabel}
              aria-pressed={day.isSelected}
              data-today={day.isToday || undefined}
              data-outside={day.isOutsideMonth || undefined}
              onClick={day.select}
            >
              {day.label}
            </button>
          )),
        )}
      </div>
      <p className="note">
        {month.monthCode}
        {month.isLeapMonth ? ' (leap month)' : ''} · {month.daysInMonth} days · {month.monthsInYear}{' '}
        months this year
      </p>
    </div>
  )
}
