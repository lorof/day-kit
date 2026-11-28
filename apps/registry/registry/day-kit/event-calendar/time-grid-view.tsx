import type {
  ColumnPreviewPlacement,
  DayCell,
  EventCreateProposal,
  InteractionSession,
  RowEventPlacement,
  TimeGridColumn,
  TimedEventLayout,
} from '@day-kit/core'
import { pointerIntersection } from '@dnd-kit/collision'
import { useDraggable, useDroppable } from '@dnd-kit/react'
import { useRef, type PointerEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { EventChip, eventColors } from '@/registry/day-kit/event-calendar/event-chip'
import { SecondaryDates } from '@/registry/day-kit/event-calendar/secondary-dates'
import type {
  CalendarEvent,
  EventCalendarInstance,
} from '@/registry/day-kit/event-calendar/use-event-calendar'

const pxPerMinute = 0.9

/** A timed event: the body moves, the bottom strip resizes (two dnd-kit draggables). */
function TimedEvent(props: {
  readonly calendar: EventCalendarInstance
  readonly item: TimedEventLayout<CalendarEvent>
}): ReactNode {
  const { calendar, item } = props
  const event = item.segment.event
  const { ref: moveRef } = useDraggable({
    id: `move:${item.segment.id}`,
    data: { kind: 'move', eventId: event.id },
  })
  const { ref: resizeRef } = useDraggable({
    id: `resize:${item.segment.id}`,
    data: { kind: 'resize', eventId: event.id },
  })
  const isDragging = calendar.getState().interactionPreview?.eventId === event.id
  return (
    <div
      className={cn('absolute z-10 p-px', isDragging && 'opacity-40')}
      style={{
        top: item.startOffsetMinutes * pxPerMinute,
        height: Math.max(item.durationMinutes * pxPerMinute, 16),
        insetInlineStart: `${String((item.column / item.columnCount) * 100)}%`,
        width: `${String((item.columnSpan / item.columnCount) * 100)}%`,
      }}
    >
      <button
        ref={moveRef}
        type="button"
        data-px-per-minute={pxPerMinute}
        className="h-full w-full cursor-grab text-start"
        onClick={() => {
          calendar.clickEvent(event.id)
        }}
      >
        <EventChip
          title={event.original.title}
          color={event.original.color}
          time={calendar.formatDateTime(event.start, { hour: 'numeric', minute: '2-digit' })}
          className="h-full whitespace-normal"
          stacked
        />
      </button>
      {item.segment.continuesAfter ? null : (
        <div ref={resizeRef} className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize" />
      )}
    </div>
  )
}

/** The event as it will land: snapped, with its new time range; red with the reason if rejected. */
function Preview(props: {
  readonly calendar: EventCalendarInstance
  readonly placement: ColumnPreviewPlacement
}): ReactNode {
  const { calendar, placement } = props
  const { preview } = placement
  const event = preview.eventId === null ? undefined : calendar.getEvent(preview.eventId)
  const time = (date: Date) => calendar.formatDateTime(date, { hour: 'numeric', minute: '2-digit' })
  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-30 p-px"
      style={{
        top: placement.startOffsetMinutes * pxPerMinute,
        height: Math.max(placement.durationMinutes * pxPerMinute, 16),
      }}
    >
      <div
        className={cn(
          'h-full overflow-hidden rounded-md border-2 border-dashed px-1.5 text-xs leading-5 shadow-lg',
          eventColors[event?.original.color ?? 'blue'],
          !preview.valid && 'border-destructive bg-destructive/15 text-destructive',
        )}
      >
        <div className="font-semibold">
          {time(preview.start)} – {time(preview.end)}
        </div>
        <div>{preview.reason ?? event?.original.title ?? 'New event'}</div>
      </div>
    </div>
  )
}

/** One day: a drop target by minute, and a surface to create events by dragging. */
function Column(props: {
  readonly calendar: EventCalendarInstance
  readonly column: TimeGridColumn
}): ReactNode {
  const { calendar, column } = props
  const { ref } = useDroppable({
    id: column.id,
    collisionDetector: pointerIntersection,
    data: { kind: 'time-column', start: column.start, end: column.end, pxPerMinute },
  })
  const creating = useRef<InteractionSession<EventCreateProposal> | undefined>(undefined)
  const preview = calendar.getPreviewInColumn(column)

  function instantAt(event: PointerEvent<HTMLDivElement>): Date {
    const offset = (event.clientY - event.currentTarget.getBoundingClientRect().top) / pxPerMinute
    return calendar.getTimeGridInstant(column, offset)
  }

  return (
    <div
      ref={ref}
      className="border-border relative touch-none border-s select-none"
      style={{ height: column.durationMinutes * pxPerMinute }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return
        event.currentTarget.setPointerCapture(event.pointerId)
        creating.current = calendar.beginEventCreate({ instant: instantAt(event) })
        creating.current.update({ instant: instantAt(event) })
      }}
      onPointerMove={(event) => {
        creating.current?.update({ instant: instantAt(event) })
      }}
      onPointerUp={() => {
        creating.current?.commit()
        creating.current = undefined
      }}
      onPointerCancel={() => {
        creating.current?.cancel()
        creating.current = undefined
      }}
    >
      {column.slots.map((slot) => (
        <div
          key={slot.id}
          className={cn(
            'border-border/50 pointer-events-none absolute inset-x-0 border-t',
            slot.wallClock.minute === 0 && 'border-border',
            // The repeated hour when clocks go back: shown twice, as two distinct slots.
            slot.isRepeated && 'bg-amber-500/10',
          )}
          style={{
            top: slot.offsetMinutes * pxPerMinute,
            height: slot.durationMinutes * pxPerMinute,
          }}
        />
      ))}
      {column.transitions.map((transition) => (
        <div
          key={transition.getTime()}
          title="Time-zone transition"
          className="pointer-events-none absolute inset-x-0 border-t-2 border-amber-500"
          style={{ top: ((transition.getTime() - column.start.getTime()) / 60_000) * pxPerMinute }}
        />
      ))}
      {calendar.getTimedEventLayout(column).map((item) => (
        <TimedEvent key={item.segment.id} calendar={calendar} item={item} />
      ))}
      {preview === null ? null : <Preview calendar={calendar} placement={preview} />}
    </div>
  )
}

function AllDayCell(props: {
  readonly day: DayCell
  readonly column: number
  readonly rows: number
}) {
  const { ref, isDropTarget } = useDroppable({
    id: `all-day:${props.day.id}`,
    collisionDetector: pointerIntersection,
    data: { kind: 'day', date: props.day.date, allDay: true },
  })
  return (
    <div
      ref={ref}
      className={cn('border-border min-h-6 border-s', isDropTarget && 'bg-primary/5')}
      style={{ gridColumn: props.column + 2, gridRow: `1 / span ${String(props.rows)}` }}
    />
  )
}

function AllDayEvent(props: {
  readonly calendar: EventCalendarInstance
  readonly placement: RowEventPlacement<CalendarEvent>
}): ReactNode {
  const { calendar, placement } = props
  const event = placement.segment.event
  const { ref } = useDraggable({
    id: `move:${placement.segment.id}`,
    data: { kind: 'move', eventId: event.id },
  })
  return (
    <button
      ref={ref}
      type="button"
      className="z-10 cursor-grab px-0.5 text-start"
      style={{
        gridColumn: `${String(placement.startColumn + 2)} / span ${String(placement.columnSpan)}`,
        gridRow: placement.lane + 1,
      }}
      onClick={() => {
        calendar.clickEvent(event.id)
      }}
    >
      <EventChip
        title={event.original.title}
        color={event.original.color}
        continuesBefore={placement.segment.continuesBefore}
        continuesAfter={placement.segment.continuesAfter}
      />
    </button>
  )
}

/** Week and day views. A 23- or 25-hour day is drawn with its real length. */
export function TimeGridView(props: {
  readonly calendar: EventCalendarInstance
  readonly days: readonly DayCell[]
}): ReactNode {
  const { calendar, days } = props
  const grid = calendar.getTimeGrid()
  const allDay = calendar.getRowEventLayout({ days, include: 'all-day' })
  const allDayPreview = calendar.getPreviewInRow(days)
  const rows = Math.max(allDay.laneCount, 1)
  const tallest = Math.max(...grid.columns.map((column) => column.durationMinutes), 60)
  const hours = grid.columns[0]?.slots.filter((slot) => slot.wallClock.minute === 0) ?? []
  // Localized weekday names from the model, never parsed out of a formatted date.
  const weekdays = calendar.getWeekdays()
  // Every row reserves the scrollbar's width, so header, all-day and time columns line up.
  const columns = {
    gridTemplateColumns: `3.5rem repeat(${String(days.length)}, minmax(0, 1fr))`,
    scrollbarGutter: 'stable',
  }

  return (
    <div className="flex flex-col">
      <div className="grid overflow-hidden" style={columns}>
        <div />
        {days.map((day) => (
          <div
            key={day.id}
            className="flex flex-col items-center gap-0.5 py-1"
            title={day.fullLabel}
          >
            <div className="text-muted-foreground text-xs">
              {weekdays.find((weekday) => weekday.weekday === day.fields.dayOfWeek)?.shortLabel}
            </div>
            {/* Day labels vary by locale ("28", "28日", "٢٨"): size to the content. */}
            <div
              className={cn(
                'flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-lg whitespace-nowrap',
                day.isToday && 'bg-primary text-primary-foreground',
              )}
            >
              {day.label}
            </div>
            <SecondaryDates day={day} className="items-center" />
          </div>
        ))}
      </div>
      <div
        className="border-border grid gap-y-0.5 overflow-hidden border-y py-1"
        style={{ ...columns, gridTemplateRows: `repeat(${String(rows)}, 1.5rem)` }}
      >
        <div
          className="text-muted-foreground pe-2 text-end text-[10px] leading-6"
          style={{ gridRow: `1 / span ${String(rows)}` }}
        >
          all-day
        </div>
        {days.map((day, column) => (
          <AllDayCell key={day.id} day={day} column={column} rows={rows} />
        ))}
        {allDay.placements
          .filter((placement) => !placement.isHidden)
          .map((placement) => (
            <AllDayEvent key={placement.segment.id} calendar={calendar} placement={placement} />
          ))}
        {allDayPreview?.preview.allDay ? (
          <div
            className="border-primary bg-primary/10 pointer-events-none z-0 rounded-md border-2 border-dashed"
            style={{
              gridColumn: `${String(allDayPreview.startColumn + 2)} / span ${String(allDayPreview.columnSpan)}`,
              gridRow: `1 / span ${String(rows)}`,
            }}
          />
        ) : null}
      </div>
      <div className="grid max-h-[70vh] overflow-y-auto pt-2" style={columns}>
        <div className="relative" style={{ height: tallest * pxPerMinute }}>
          {hours.map((slot) => (
            <div
              key={slot.id}
              className="text-muted-foreground absolute end-2 -translate-y-1/2 text-[10px]"
              style={{ top: slot.offsetMinutes * pxPerMinute }}
            >
              {slot.label}
            </div>
          ))}
        </div>
        {grid.columns.map((column) => (
          <Column key={column.id} calendar={calendar} column={column} />
        ))}
      </div>
    </div>
  )
}
