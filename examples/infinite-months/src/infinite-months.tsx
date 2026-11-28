import { monthViewFeature, type RangeSelection } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useRef, useState, type ReactNode } from 'react'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

/** 100 years of months; only the visible ones are rendered. */
export const monthCount = 1200
// Six week rows for every month (`fixedWeeks`), so every item has the same, known height.
const monthHeight = 36 + 6 * 40 + 16

export function InfiniteMonths(props: {
  readonly timeZone: string
  readonly onChange: (range: RangeSelection | null) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    fixedWeeks: true,
    selectionMode: 'range',
    minDate: new Date(), // no past days
    maxRangeLength: 30,
    onSelectionChange: props.onChange,
  })
  // A fixed origin: list index i is the month i months after the origin's month. (The calendar's
  // active date moves when a day is selected, so it would make a poor origin.)
  const [origin] = useState(() => calendar.getToday())

  const scroller = useRef<HTMLDivElement>(null)
  // React Compiler skips components using useVirtualizer (its API is not memoizable); fine here.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: monthCount,
    getScrollElement: () => scroller.current,
    estimateSize: () => monthHeight,
    overscan: 1,
    // A first render before the scroll element is measured (also used by tests and SSR).
    initialRect: { width: 360, height: 600 },
  })
  const items = virtualizer.getVirtualItems()
  const selection = calendar.getSelection()
  const isPicking = selection?.end === null

  return (
    <div>
      <div className="toolbar">
        <h2>Pick your dates</h2>
        <button
          type="button"
          onClick={() => {
            virtualizer.scrollToIndex(0, { align: 'start' })
          }}
        >
          Today
        </button>
        <button
          type="button"
          disabled={selection === null}
          onClick={() => {
            if (selection === null) return
            const index = calendar.getMonthOffset(origin, selection.start)
            virtualizer.scrollToIndex(index, { align: 'start' })
          }}
        >
          Selection
        </button>
      </div>
      <div className="weekdays">
        {calendar.getWeekdays().map((weekday) => (
          <div key={weekday.weekday}>{weekday.shortLabel}</div>
        ))}
      </div>
      <div
        ref={scroller}
        className="scroller"
        onMouseLeave={() => {
          calendar.setRangePreview(null)
        }}
      >
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            // Random access: any month, without navigating the calendar.
            const month = calendar.getMonthModelAt(origin, item.index)
            return (
              <section
                key={month.id}
                className="month"
                style={{ height: item.size, transform: `translateY(${item.start}px)` }}
              >
                <h3>{month.label}</h3>
                <div className="days">
                  {month.weeks.flatMap((week) =>
                    week.days.map((day) =>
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
            )
          })}
        </div>
      </div>
      <p className="note" data-testid="rendered">
        Rendering {items.length} of {monthCount} months
      </p>
    </div>
  )
}
