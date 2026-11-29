import type { DayCell, EventSegment, MonthModel, RowEventPlacement, WeekRow } from '@day-kit/core'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDraggable, useDroppable } from '@dnd-kit/react'
import { useRowLaneLimit } from '@day-kit/react'
import { useRef, useState, type ReactNode } from 'react'
import { EventChip } from '../components/event-chip'
import { SecondaryDates } from '../components/secondary-dates'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { cn } from '../utils/cn'
import type { PlaygroundEvent } from '../utils/playground-event'

/** A day cell: selectable, and a dnd-kit drop target carrying its own date (no cell arithmetic). */
function DayCellTarget(props: {
  readonly calendar: PlaygroundCalendar
  readonly day: DayCell
  readonly column: number
}): ReactNode {
  const { calendar, day } = props
  const { ref, isDropTarget } = useDroppable({
    collisionDetector: pointerIntersection,
    id: `day:${day.id}`,
    data: { kind: 'day', date: day.date, allDay: false },
  })
  return (
    <button
      ref={ref}
      type="button"
      className={cn(
        'flex items-start justify-end border-s border-zinc-100 p-1 text-xs first:border-s-0 dark:border-zinc-900',
        day.isOutsideMonth && 'bg-zinc-50 text-zinc-400 dark:bg-zinc-900/40',
        day.isWeekend && !day.isOutsideMonth && 'text-rose-600 dark:text-rose-400',
        day.isInRange && 'bg-sky-50 dark:bg-sky-950/40',
        day.isDisabled && 'text-zinc-300 line-through dark:text-zinc-700',
        isDropTarget && 'bg-sky-500/10',
      )}
      style={{ gridColumn: props.column + 1, gridRow: '1 / -1' }}
      onClick={() => {
        day.select()
        calendar.clickDate(day.date)
      }}
    >
      <span
        className={cn(
          'flex h-6 min-w-6 items-center justify-center rounded-full px-1 whitespace-nowrap',
          day.isToday && 'bg-sky-600 font-bold text-white',
          day.isSelected && !day.isToday && 'ring-2 ring-sky-500',
        )}
      >
        {day.label}
      </span>
      <SecondaryDates day={day} className="ms-1 mt-0.5" />
    </button>
  )
}

function EventBar(props: {
  readonly calendar: PlaygroundCalendar
  readonly placement: RowEventPlacement<PlaygroundEvent>
}): ReactNode {
  const { calendar, placement } = props
  const { segment } = placement
  const eventId = segment.event.id
  const { ref } = useDraggable({ id: `move:${segment.id}`, data: { kind: 'event-move', eventId } })
  return (
    <div
      ref={ref}
      className={cn(
        'z-10 cursor-grab px-0.5',
        calendar.getState().interactionPreview?.eventId === eventId && 'opacity-40',
      )}
      // The lane for useRowLaneLimit: it measures where lanes start and how far apart they are.
      data-lane={placement.lane}
      style={{
        gridColumn: `${String(placement.startColumn + 1)} / span ${String(placement.columnSpan)}`,
        gridRow: placement.lane + 2,
      }}
      onClick={() => {
        calendar.selectEvent(eventId)
        calendar.clickEvent(eventId)
      }}
    >
      <EventChip
        event={segment.event}
        label={
          segment.allDay
            ? undefined
            : calendar.formatDateTime(segment.start, { hour: 'numeric', minute: '2-digit' })
        }
        isSelected={calendar.getState().selectedEventId === eventId}
        continuesBefore={segment.continuesBefore}
        continuesAfter={segment.continuesAfter}
      />
    </div>
  )
}

/**
 * "+N more": the library hands over the hidden segments (`hiddenByDay`); what the click does is
 * the app's choice. Here: a popover with the day's hidden events and a jump to the day view.
 */
function MoreCell(props: {
  readonly calendar: PlaygroundCalendar
  readonly day: DayCell
  readonly hidden: readonly EventSegment<PlaygroundEvent>[]
  readonly column: number
  readonly row: number
  readonly isOpen: boolean
  readonly onToggle: (open: boolean) => void
}): ReactNode {
  const { calendar, day, hidden } = props
  return (
    <div
      className={cn('relative z-10', props.isOpen && 'z-40')}
      style={{ gridColumn: props.column + 1, gridRow: props.row }}
    >
      <button
        type="button"
        // Measured by useRowLaneLimit: its height stays free under the lanes.
        data-lane-more=""
        className="w-full rounded px-1 text-start text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        onClick={() => {
          props.onToggle(!props.isOpen)
        }}
      >
        <bdi>+{hidden.length} more</bdi>
      </button>
      {props.isOpen ? (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={() => {
              props.onToggle(false)
            }}
          />
          <div
            className={cn(
              'absolute top-0 z-30 flex w-56 flex-col gap-1 rounded-lg border border-zinc-200 bg-white p-2 shadow-xl dark:border-zinc-700 dark:bg-zinc-900',
              props.column > 3 ? 'end-0' : 'start-0',
            )}
          >
            <div className="flex items-center justify-between gap-2 pb-1 text-xs font-semibold">
              <span className="truncate">{day.fullLabel}</span>
              <button
                type="button"
                className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                onClick={() => {
                  props.onToggle(false)
                }}
              >
                ✕
              </button>
            </div>
            {hidden.map((segment) => (
              <div
                key={segment.id}
                className="cursor-pointer"
                onClick={() => {
                  calendar.selectEvent(segment.event.id)
                  calendar.clickEvent(segment.event.id)
                }}
              >
                <EventChip
                  event={segment.event}
                  label={
                    segment.allDay
                      ? undefined
                      : calendar.formatDateTime(segment.start, {
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                  }
                  isSelected={calendar.getState().selectedEventId === segment.event.id}
                />
              </div>
            ))}
            <button
              type="button"
              className="mt-1 rounded bg-sky-600 px-2 py-1 text-xs font-medium text-white hover:bg-sky-700"
              onClick={() => {
                props.onToggle(false)
                calendar.goToDate(day.date)
                calendar.setView('day')
              }}
            >
              Open day
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}

function WeekEvents(props: {
  readonly calendar: PlaygroundCalendar
  readonly week: WeekRow
  readonly openMore: string | null
  readonly onOpenMore: (key: string | null) => void
  readonly fitLanes: boolean
}): ReactNode {
  const { calendar, week } = props
  const row = useRef<HTMLDivElement>(null)
  // Fit mode: as many lanes as the week's height allows, measured from the rendered bars.
  const fitted = useRowLaneLimit(row)
  const layout = calendar.getRowEventLayout({
    days: week.days,
    maxLanes: props.fitLanes ? fitted : undefined,
  })
  const preview = calendar.getPreviewInRow(week.days)
  // The preview overlays the target days; it never adds a lane (no layout shift while dragging).
  const lanes = layout.laneCount
  const secondaryCount = week.days[0]?.secondary.length ?? 0
  // The day-number row grows by one line per secondary calendar, so events never cover it.
  const dayRow = `${String(1.75 + 0.75 * secondaryCount)}rem`
  return (
    <div
      ref={row}
      className={cn(
        'grid grid-cols-7 border-t border-zinc-200 dark:border-zinc-800',
        // Fit mode: the month gives the week its height; lanes are as tall as their bars.
        props.fitLanes ? 'min-h-0' : 'min-h-24',
      )}
      style={{
        gridTemplateRows: props.fitLanes
          ? `${dayRow} repeat(${String(lanes)}, auto) minmax(0, 1fr)`
          : `${dayRow} repeat(${String(lanes)}, 1.4rem) 1.25rem`,
      }}
    >
      {week.days.map((day, column) => (
        <DayCellTarget key={day.id} calendar={calendar} day={day} column={column} />
      ))}
      {layout.placements
        .filter((placement) => !placement.isHidden)
        .map((placement) => (
          <EventBar key={placement.segment.id} calendar={calendar} placement={placement} />
        ))}
      {preview === null ? null : (
        <div
          className={cn(
            'pointer-events-none z-0 rounded border-2 border-dashed',
            preview.preview.valid
              ? 'border-sky-500 bg-sky-500/15'
              : 'border-rose-500 bg-rose-500/15',
          )}
          style={{
            gridColumn: `${String(preview.startColumn + 1)} / span ${String(preview.columnSpan)}`,
            gridRow: '1 / -1',
          }}
        />
      )}
      {layout.hiddenByDay.map((hidden, column) => {
        const day = week.days[column]
        if (hidden.length === 0 || day === undefined) return null
        const key = `${week.id}:${String(column)}`
        return (
          <MoreCell
            key={key}
            calendar={calendar}
            day={day}
            hidden={hidden}
            column={column}
            row={lanes + 2}
            isOpen={props.openMore === key}
            onToggle={(open) => {
              props.onOpenMore(open ? key : null)
            }}
          />
        )
      })}
    </div>
  )
}

/** Month grids with event lanes, "+N more" overflow and drag between days (dnd-kit + sessions). */
export function MonthEventsView(props: {
  readonly calendar: PlaygroundCalendar
  readonly months: readonly MonthModel[]
  readonly fitLanes: boolean
}): ReactNode {
  const { calendar } = props
  // One "+N more" popover at a time, across all weeks and months.
  const [openMore, setOpenMore] = useState<string | null>(null)
  return (
    <div className={cn('grid gap-6 select-none', props.months.length > 1 && 'lg:grid-cols-2')}>
      {props.months.map((month) => (
        <section
          key={month.id}
          dir={calendar.getLocalization().direction}
          // Fit mode: the month follows the window height (resize it); weeks share it equally.
          className={cn(props.fitLanes && 'flex h-[70vh] min-h-80 flex-col')}
        >
          {props.months.length > 1 ? (
            <h3 className="mb-2 text-sm font-semibold">{month.label}</h3>
          ) : null}
          <div className="grid grid-cols-7 pb-1 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {month.weekdays.map((weekday) => (
              <div key={weekday.weekday} className={cn(weekday.isWeekend && 'text-rose-500')}>
                {weekday.shortLabel}
              </div>
            ))}
          </div>
          <div
            className={cn(props.fitLanes && 'grid min-h-0 flex-1')}
            style={
              props.fitLanes
                ? { gridTemplateRows: `repeat(${String(month.weeks.length)}, minmax(0, 1fr))` }
                : undefined
            }
          >
            {month.weeks.map((week) => (
              <WeekEvents
                key={week.id}
                calendar={calendar}
                week={week}
                openMore={openMore}
                onOpenMore={setOpenMore}
                fitLanes={props.fitLanes}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
