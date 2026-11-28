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
import { EventChip } from '../components/event-chip'
import { SecondaryDates } from '../components/secondary-dates'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { cn } from '../utils/cn'
import { eventColorClasses } from '../utils/playground-event'
import type { PlaygroundEvent } from '../utils/playground-event'

const pxPerMinute = 0.8

interface TimeGridViewProps {
  readonly calendar: PlaygroundCalendar
  readonly days: readonly DayCell[]
}

function DayHeader(props: { readonly day: DayCell; readonly weekday: string }): ReactNode {
  return (
    <div
      className={cn(
        'py-1 text-center text-xs',
        props.day.isToday && 'font-bold text-sky-600 dark:text-sky-400',
      )}
    >
      <div className="text-zinc-500 dark:text-zinc-400">{props.weekday}</div>
      <div className="text-base whitespace-nowrap">{props.day.label}</div>
      <SecondaryDates day={props.day} className="items-center" />
    </div>
  )
}

/** A timed event: the body moves (dnd-kit draggable), the bottom strip resizes (a sibling draggable). */
function TimedEventBlock(props: {
  readonly calendar: PlaygroundCalendar
  readonly item: TimedEventLayout<PlaygroundEvent>
}): ReactNode {
  const { calendar, item } = props
  const eventId = item.segment.event.id
  const { ref: bodyRef } = useDraggable({
    id: `move:${item.segment.id}`,
    data: { kind: 'event-move', eventId, surface: 'time-grid' },
  })
  const { ref: resizeRef } = useDraggable({
    id: `resize:${item.segment.id}`,
    data: { kind: 'event-resize', eventId, edge: 'end' },
  })
  const preview = calendar.getState().interactionPreview
  return (
    <div
      className={cn('absolute z-10 p-px', preview?.eventId === eventId && 'opacity-40')}
      style={{
        top: item.startOffsetMinutes * pxPerMinute,
        height: Math.max(item.durationMinutes * pxPerMinute, 14),
        left: `${String((item.column / item.columnCount) * 100)}%`,
        width: `${String((item.columnSpan / item.columnCount) * 100)}%`,
      }}
    >
      <div
        ref={bodyRef}
        data-px-per-minute={pxPerMinute}
        className="h-full cursor-grab"
        onClick={() => {
          calendar.selectEvent(eventId)
          calendar.clickEvent(eventId)
        }}
      >
        <EventChip
          event={item.segment.event}
          label={calendar.formatDateTime(item.segment.event.start, {
            hour: 'numeric',
            minute: '2-digit',
          })}
          isSelected={calendar.getState().selectedEventId === eventId}
          className="h-full whitespace-normal"
          stacked
        />
      </div>
      {item.segment.continuesAfter ? null : (
        <div ref={resizeRef} className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize" />
      )}
    </div>
  )
}

/**
 * The event as it will land: drawn at the snapped position with its own colours, the new time
 * range and a dashed outline (red with the reason when the change would be rejected).
 */
function PreviewMirror(props: {
  readonly calendar: PlaygroundCalendar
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
        height: Math.max(placement.durationMinutes * pxPerMinute, 14),
      }}
    >
      <div
        className={cn(
          'h-full overflow-hidden rounded border-2 border-dashed px-1.5 text-xs leading-5 shadow-lg',
          event === undefined
            ? 'border-sky-500 bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100'
            : eventColorClasses[event.original.color],
          !preview.valid &&
            'border-rose-500 bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100',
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

/** A time-grid column: a dnd-kit drop target, and a drag-to-create surface (interaction session). */
function TimeColumn(props: {
  readonly calendar: PlaygroundCalendar
  readonly column: TimeGridColumn
}): ReactNode {
  const { calendar, column } = props
  const { ref } = useDroppable({
    collisionDetector: pointerIntersection,
    id: column.id,
    data: { kind: 'time-column', start: column.start, end: column.end, pxPerMinute },
  })
  const createRef = useRef<InteractionSession<EventCreateProposal> | undefined>(undefined)
  const preview = calendar.getPreviewInColumn(column)

  function instantAt(event: PointerEvent<HTMLDivElement>): Date {
    const offsetMinutes =
      (event.clientY - event.currentTarget.getBoundingClientRect().top) / pxPerMinute
    return calendar.getTimeGridInstant(column, offsetMinutes)
  }

  return (
    <div
      ref={ref}
      data-column-index={column.dayKey}
      className="relative touch-none border-s border-zinc-200 select-none dark:border-zinc-800"
      style={{ height: column.durationMinutes * pxPerMinute }}
      onPointerDown={(event) => {
        if (event.target !== event.currentTarget) return
        event.currentTarget.setPointerCapture(event.pointerId)
        const session = calendar.beginEventCreate({ instant: instantAt(event) })
        session.update({ instant: instantAt(event) })
        createRef.current = session
      }}
      onPointerMove={(event) => {
        createRef.current?.update({ instant: instantAt(event) })
      }}
      onPointerUp={() => {
        const session = createRef.current
        createRef.current = undefined
        if (session === undefined) return
        const preview = calendar.getState().interactionPreview
        if (preview !== null) calendar.selectTimeRange(preview)
        session.commit()
      }}
      onPointerCancel={() => {
        createRef.current?.cancel()
        createRef.current = undefined
      }}
    >
      {column.slots.map((slot) => (
        <div
          key={slot.id}
          className={cn(
            'pointer-events-none absolute inset-x-0 border-t border-zinc-100 dark:border-zinc-900',
            slot.wallClock.minute === 0 && 'border-zinc-200 dark:border-zinc-800',
            slot.isRepeated && 'bg-amber-500/5',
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
          className="pointer-events-none absolute inset-x-0 border-t-2 border-amber-500"
          style={{ top: ((transition.getTime() - column.start.getTime()) / 60_000) * pxPerMinute }}
          title="Time-zone transition"
        />
      ))}
      {calendar.getTimedEventLayout(column).map((item) => (
        <TimedEventBlock key={item.segment.id} calendar={calendar} item={item} />
      ))}
      {preview === null ? null : <PreviewMirror calendar={calendar} placement={preview} />}
    </div>
  )
}

function AllDayCell(props: {
  readonly day: DayCell
  readonly column: number
  readonly rows: number
}): ReactNode {
  const { ref, isDropTarget } = useDroppable({
    collisionDetector: pointerIntersection,
    id: `all-day:${props.day.id}`,
    data: { kind: 'day', date: props.day.date, allDay: true },
  })
  return (
    <div
      ref={ref}
      className={cn(
        'min-h-6 border-s border-zinc-100 dark:border-zinc-900',
        isDropTarget && 'bg-sky-500/10',
      )}
      style={{ gridColumn: props.column + 2, gridRow: `1 / span ${String(props.rows)}` }}
    />
  )
}

function AllDayChip(props: {
  readonly calendar: PlaygroundCalendar
  readonly placement: RowEventPlacement<PlaygroundEvent>
}): ReactNode {
  const { calendar, placement } = props
  const eventId = placement.segment.event.id
  const { ref } = useDraggable({
    id: `move:${placement.segment.id}`,
    data: { kind: 'event-move', eventId },
  })
  return (
    <div
      ref={ref}
      className={cn(
        'z-10 cursor-grab',
        calendar.getState().interactionPreview?.eventId === eventId && 'opacity-40',
      )}
      style={{
        gridColumn: `${String(placement.startColumn + 2)} / span ${String(placement.columnSpan)}`,
        gridRow: placement.lane + 1,
      }}
      onClick={() => {
        calendar.selectEvent(eventId)
        calendar.clickEvent(eventId)
      }}
    >
      <EventChip
        event={placement.segment.event}
        isSelected={calendar.getState().selectedEventId === eventId}
        continuesBefore={placement.segment.continuesBefore}
        continuesAfter={placement.segment.continuesAfter}
      />
    </div>
  )
}

/**
 * Day/week time grid. Positions use the library's elapsed-minute axis, so 23- and 25-hour days
 * render with their real length; drag and drop goes through interaction sessions.
 */
export function TimeGridView(props: TimeGridViewProps): ReactNode {
  const { calendar, days } = props
  const grid = calendar.getTimeGrid()
  const allDay = calendar.getRowEventLayout({ days, include: 'all-day' })
  const allDayPreview = calendar.getPreviewInRow(days)
  // The preview overlays the target days; it never adds a row (no layout shift while dragging).
  const rows = Math.max(allDay.laneCount, 1)
  const tallest = Math.max(...grid.columns.map((column) => column.durationMinutes), 60)
  const gutterSlots = grid.columns[0]?.slots.filter((slot) => slot.wallClock.minute === 0) ?? []
  const weekdays = calendar.getWeekdays()
  // Every row reserves the scrollbar's width, so header, all-day and time columns line up.
  const templateColumns = {
    gridTemplateColumns: `3.5rem repeat(${String(grid.columns.length)}, minmax(0, 1fr))`,
    scrollbarGutter: 'stable',
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid overflow-hidden" style={templateColumns}>
        <div />
        {days.map((day) => (
          <DayHeader
            key={day.id}
            day={day}
            weekday={
              weekdays.find((weekday) => weekday.weekday === day.fields.dayOfWeek)?.shortLabel ?? ''
            }
          />
        ))}
      </div>
      <div
        className="grid gap-y-0.5 overflow-hidden border-y border-zinc-200 py-1 dark:border-zinc-800"
        style={{ ...templateColumns, gridTemplateRows: `repeat(${String(rows)}, 1.4rem)` }}
      >
        <div className="text-[10px] text-zinc-400" style={{ gridRow: `1 / span ${String(rows)}` }}>
          all-day
        </div>
        {days.map((day, column) => (
          <AllDayCell key={day.id} day={day} column={column} rows={rows} />
        ))}
        {allDay.placements
          .filter((placement) => !placement.isHidden)
          .map((placement) => (
            <AllDayChip key={placement.segment.id} calendar={calendar} placement={placement} />
          ))}
        {allDayPreview?.preview.allDay ? (
          <div
            className="pointer-events-none z-0 rounded border-2 border-dashed border-sky-500 bg-sky-500/15"
            style={{
              gridColumn: `${String(allDayPreview.startColumn + 2)} / span ${String(allDayPreview.columnSpan)}`,
              gridRow: `1 / span ${String(rows)}`,
            }}
          />
        ) : null}
      </div>
      <div className="grid max-h-[65vh] overflow-y-auto pt-2" style={templateColumns}>
        <div className="relative" style={{ height: tallest * pxPerMinute }}>
          {gutterSlots.map((slot) => (
            <div
              key={slot.id}
              className="absolute end-1 -translate-y-1/2 text-[10px] text-zinc-400"
              style={{ top: slot.offsetMinutes * pxPerMinute }}
            >
              {slot.label}
            </div>
          ))}
        </div>
        {grid.columns.map((column) => (
          <TimeColumn key={column.id} calendar={calendar} column={column} />
        ))}
      </div>
    </div>
  )
}
