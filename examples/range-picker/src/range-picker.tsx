import { monthViewFeature, type DisabledDateContext, type RangeSelection } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

// Stable reference: predicates are compared by reference.
function isWeekend(_date: Date, context: DisabledDateContext): boolean {
  return context.isWeekend
}

export function RangePicker(props: {
  readonly timeZone: string
  readonly minDate: Date
  readonly onChange: (range: RangeSelection | null) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    numberOfMonths: 2,
    selectionMode: 'range',
    minDate: props.minDate, // earlier days are disabled, and navigation stops there
    maxRangeLength: 14, // inclusive number of days
    isDateDisabled: isWeekend, // weekends cannot start or end a range…
    rangeDisabledPolicy: 'allow', // …but a range may span them
    onSelectionChange: props.onChange,
  })
  const isPicking = calendar.getSelection()?.end === null

  return (
    <div>
      <div className="toolbar">
        <h2>Pick up to two weeks</h2>
        <button
          type="button"
          aria-label="Previous month"
          disabled={!calendar.canNavigatePrevious()}
          onClick={calendar.previous}
        >
          ‹
        </button>
        <button type="button" aria-label="Next month" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div
        className="months"
        onMouseLeave={() => {
          calendar.setRangePreview(null)
        }}
      >
        {calendar.getMonthModels().map((month) => (
          <section key={month.id}>
            <h3>{month.label}</h3>
            <div className="weekdays">
              {month.weekdays.map((weekday) => (
                <div key={weekday.weekday}>{weekday.shortLabel}</div>
              ))}
            </div>
            <div className="days">
              {month.weeks.flatMap((week) =>
                week.days.map((day) =>
                  // Outside days belong to the neighbouring grid; leave the cell empty.
                  day.isOutsideMonth ? (
                    <span key={day.id} />
                  ) : (
                    <button
                      key={day.id}
                      type="button"
                      disabled={day.isDisabled}
                      aria-label={day.fullLabel}
                      aria-pressed={day.isSelected}
                      data-today={day.isToday || undefined}
                      data-range-edge={day.isRangeStart || day.isRangeEnd || undefined}
                      data-in-range={day.isInRange || day.isRangePreview || undefined}
                      onClick={day.select}
                      onMouseEnter={
                        isPicking
                          ? () => {
                              calendar.setRangePreview(day.date)
                            }
                          : undefined
                      }
                    >
                      {day.label}
                    </button>
                  ),
                ),
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
