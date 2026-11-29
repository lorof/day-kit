import type { DayCell, EventSegment, RowEventPlacement, WeekRow } from '@day-kit/core'
import { pointerIntersection } from '@dnd-kit/collision'
import { useRowLaneLimit } from '@day-kit/react'
import { useDraggable, useDroppable } from '@dnd-kit/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
// Only the class generator: it is the same in every shadcn base (Radix, Base UI, React Aria).
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { EventChip } from '@/registry/day-kit/event-calendar/event-chip'
import { SecondaryDates } from '@/registry/day-kit/event-calendar/secondary-dates'
import type {
  CalendarEvent,
  EventCalendarInstance,
} from '@/registry/day-kit/event-calendar/use-event-calendar'

function timeLabel(calendar: EventCalendarInstance, segment: EventSegment<CalendarEvent>) {
  if (segment.allDay || segment.continuesBefore) return undefined
  return calendar.formatDateTime(segment.start, { hour: 'numeric', minute: '2-digit' })
}

/** A day cell: a drop target carrying its own date, so dropping needs no cell arithmetic. */
function DayCellTarget(props: {
  readonly calendar: EventCalendarInstance
  readonly day: DayCell
  readonly column: number
}): ReactNode {
  const { calendar, day } = props
  const { ref, isDropTarget } = useDroppable({
    id: `day:${day.id}`,
    collisionDetector: pointerIntersection,
    data: { kind: 'day', date: day.date, allDay: false },
  })
  return (
    <div
      ref={ref}
      className={cn(
        'border-border flex flex-col items-end border-s p-1 first:border-s-0',
        day.isOutsideMonth && 'bg-muted/40 text-muted-foreground',
        isDropTarget && 'bg-primary/5',
      )}
      style={{ gridColumn: props.column + 1, gridRow: '1 / -1' }}
    >
      <button
        type="button"
        className={cn(
          // Sized to the label: "28", "28日" and "٢٨" all fit.
          'hover:bg-accent flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs whitespace-nowrap',
          day.isToday && 'bg-primary text-primary-foreground hover:bg-primary font-semibold',
        )}
        onClick={() => {
          calendar.batch(() => {
            calendar.goToDate(day.date)
            calendar.setView('day')
          })
        }}
      >
        {day.label}
      </button>
      <SecondaryDates day={day} className="items-end px-1" />
    </div>
  )
}

function EventBar(props: {
  readonly calendar: EventCalendarInstance
  readonly placement: RowEventPlacement<CalendarEvent>
}): ReactNode {
  const { calendar, placement } = props
  const { segment } = placement
  const { ref } = useDraggable({
    id: `move:${segment.id}`,
    data: { kind: 'move', eventId: segment.event.id },
  })
  const isDragging = calendar.getState().interactionPreview?.eventId === segment.event.id
  return (
    <button
      ref={ref}
      type="button"
      className={cn('z-10 cursor-grab px-0.5 text-start', isDragging && 'opacity-40')}
      // The lane, for useRowLaneLimit: it measures where lanes start and how far apart they are.
      data-lane={placement.lane}
      style={{
        gridColumn: `${String(placement.startColumn + 1)} / span ${String(placement.columnSpan)}`,
        gridRow: placement.lane + 2,
      }}
      onClick={() => {
        calendar.clickEvent(segment.event.id)
      }}
    >
      <EventChip
        title={segment.event.original.title}
        color={segment.event.original.color}
        time={timeLabel(calendar, segment)}
        continuesBefore={segment.continuesBefore}
        continuesAfter={segment.continuesAfter}
      />
    </button>
  )
}

/**
 * "+N more": the hidden events of one day and a way into the day view. A small self-contained
 * popover (logical positioning, so it works right-to-left); swap in your base's Popover if you like.
 */
function MoreEvents(props: {
  readonly calendar: EventCalendarInstance
  readonly day: DayCell
  readonly hidden: readonly EventSegment<CalendarEvent>[]
  readonly column: number
  readonly row: number
}): ReactNode {
  const { calendar, day, hidden } = props
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      if (event instanceof PointerEvent && root.current?.contains(event.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div
      ref={root}
      className={cn('relative z-10', open && 'z-40')}
      style={{ gridColumn: props.column + 1, gridRow: props.row }}
    >
      <button
        type="button"
        aria-expanded={open}
        // Measured by useRowLaneLimit: its height stays free under the lanes.
        data-lane-more=""
        className="text-muted-foreground hover:bg-accent mx-0.5 rounded-sm px-1 text-start text-[11px] font-medium"
        onClick={() => {
          setOpen(!open)
        }}
      >
        {/* <bdi>: the "+N" keeps its order inside right-to-left text. */}
        <bdi>+{hidden.length} more</bdi>
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label={day.fullLabel}
          className={cn(
            'bg-popover text-popover-foreground absolute top-0 flex w-60 flex-col gap-1 rounded-lg border p-2 shadow-md',
            // Open towards the middle of the week, in either reading direction.
            props.column > 3 ? 'end-0' : 'start-0',
          )}
        >
          <div className="px-1 pb-1 text-sm font-semibold">{day.fullLabel}</div>
          {hidden.map((segment) => (
            <button
              key={segment.id}
              type="button"
              className="text-start"
              onClick={() => {
                calendar.clickEvent(segment.event.id)
              }}
            >
              <EventChip
                title={segment.event.original.title}
                color={segment.event.original.color}
                time={timeLabel(calendar, segment)}
              />
            </button>
          ))}
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'mt-1')}
            onClick={() => {
              setOpen(false)
              calendar.batch(() => {
                calendar.goToDate(day.date)
                calendar.setView('day')
              })
            }}
          >
            Open day
          </button>
        </div>
      ) : null}
    </div>
  )
}

function Week(props: {
  readonly calendar: EventCalendarInstance
  readonly week: WeekRow
}): ReactNode {
  const { calendar, week } = props
  const row = useRef<HTMLDivElement>(null)
  // As many lanes as fit the cell, measured from the rendered events: no pixel constants here.
  const maxLanes = useRowLaneLimit(row)
  const layout = calendar.getRowEventLayout({ days: week.days, maxLanes })
  const preview = calendar.getPreviewInRow(week.days)
  // The drag preview overlays the target days and never adds a lane: no layout shift.
  const lanes = layout.laneCount
  const secondaryCount = week.days[0]?.secondary.length ?? 0
  return (
    <div
      ref={row}
      className="border-border grid min-h-0 grid-cols-7 border-t"
      style={{
        // The day-number row grows by one line per secondary calendar, so events never cover it.
        // Lanes are as tall as their events; the rest of the cell holds "+N more".
        gridTemplateRows: `${String(2 + 0.75 * secondaryCount)}rem repeat(${String(lanes)}, auto) minmax(0, 1fr)`,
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
            'pointer-events-none z-0 rounded-md border-2 border-dashed',
            preview.preview.valid
              ? 'border-primary bg-primary/10'
              : 'border-destructive bg-destructive/10',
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
        return (
          <MoreEvents
            key={day.id}
            calendar={calendar}
            day={day}
            hidden={hidden}
            column={column}
            row={lanes + 2}
          />
        )
      })}
    </div>
  )
}

export function MonthView(props: { readonly calendar: EventCalendarInstance }): ReactNode {
  const { calendar } = props
  const month = calendar.getMonthModel()
  return (
    // Fills the calendar's height when it has one (className="h-[720px]"), 36rem otherwise.
    <div className="flex min-h-0 flex-[1_1_36rem] flex-col select-none">
      <div className="text-muted-foreground grid grid-cols-7 pb-1 text-center text-xs font-medium">
        {month.weekdays.map((weekday) => (
          <div key={weekday.weekday}>{weekday.shortLabel}</div>
        ))}
      </div>
      {/* Weeks share the height equally, whatever their events: the cells decide what fits. */}
      <div
        className="grid min-h-0 flex-1"
        style={{ gridTemplateRows: `repeat(${String(month.weeks.length)}, minmax(0, 1fr))` }}
      >
        {month.weeks.map((week) => (
          <Week key={week.id} calendar={calendar} week={week} />
        ))}
      </div>
    </div>
  )
}
