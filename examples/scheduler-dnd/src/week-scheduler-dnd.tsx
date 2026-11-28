import {
  eventInteractionsFeature,
  eventLayoutFeature,
  eventsFeature,
  timeGridFeature,
  weekViewFeature,
  type EventChangeProposal,
  type InteractionSession,
  type TimeGridColumn,
  type TimedEventLayout,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'
import { pointerIntersection } from '@dnd-kit/collision'
import { PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom'
import {
  DragDropProvider,
  DragOverlay,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from '@dnd-kit/react'
import { useRef, type ReactNode } from 'react'

export interface Appointment {
  readonly id: string
  readonly title: string
  readonly startsAt: Date
  readonly endsAt: Date
}

const dateEngine = createTemporalDateEngine()
const appointments = eventsFeature<Appointment>()
const features = [
  weekViewFeature,
  timeGridFeature,
  appointments,
  eventLayoutFeature(appointments),
  eventInteractionsFeature(appointments),
] as const

const pxPerMinute = 1
// Short clicks stay clicks; a drag starts after the pointer moves 4px.
const sensors = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 4 })],
  }),
]

interface SchedulerProps {
  readonly events: readonly Appointment[]
  readonly timeZone: string
  readonly onEventChange: (change: EventChangeProposal<Appointment>) => void
}

function useSchedulerCalendar(props: SchedulerProps) {
  return useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    initialState: { view: 'week' },
    events: props.events,
    getEventId: (event) => event.id,
    getEventStart: (event) => event.startsAt,
    getEventEnd: (event) => event.endsAt,
    slotDurationMinutes: 30,
    snapDurationMinutes: 15,
    startTime: '08:00',
    endTime: '18:00',
    // Your own rule, checked live while dragging and again on drop.
    validateEventChange: (change) =>
      change.proposed.end.getTime() - change.proposed.start.getTime() <= 3 * 3_600_000 ||
      'Events can be at most 3 hours long',
    onEventChange: props.onEventChange,
  })
}

type SchedulerCalendar = ReturnType<typeof useSchedulerCalendar>
type Session = InteractionSession<EventChangeProposal<Appointment>>
type DragOperation = DragEndEvent['operation']

/** What draggables and droppables carry (dnd-kit types `data` loosely). */
type SourceData = { readonly kind: 'move' | 'resize'; readonly eventId: string }
type TargetData = { readonly column: TimeGridColumn }

/**
 * Maps dnd-kit operations to interaction sessions. dnd-kit tracks the pointer; the session turns
 * "this instant in this column" into a snapped, validated proposal and a live preview.
 */
function useSessionDnd(calendar: SchedulerCalendar) {
  const session = useRef<Session | undefined>(undefined)

  function sync(operation: DragOperation): void {
    const target = operation.target
    const data = target?.data as TargetData | undefined
    if (session.current === undefined || data === undefined || target?.element === undefined) return
    const top = target.element.getBoundingClientRect().top
    const offsetMinutes = (operation.position.current.y - top) / pxPerMinute
    session.current.update({ instant: calendar.getTimeGridInstant(data.column, offsetMinutes) })
  }

  return {
    sensors,
    onDragStart(event: Parameters<NonNullable<DragDropProviderProps['onDragStart']>>[0]) {
      const data = event.operation.source?.data as SourceData | undefined
      if (data === undefined) return
      if (data.kind === 'resize') {
        session.current = calendar.beginEventResize(data.eventId, 'end')
        return
      }
      // Keep the grabbed point of the event under the pointer.
      const element = event.operation.source?.element
      const pointer = event.operation.activatorEvent
      const grabOffsetMinutes =
        element !== undefined && pointer instanceof PointerEvent
          ? (pointer.clientY - element.getBoundingClientRect().top) / pxPerMinute
          : 0
      session.current = calendar.beginEventMove(data.eventId, { grabOffsetMinutes })
    },
    // The drop target can change after a move, so sync on both and once more before committing.
    onDragMove(event: { operation: DragOperation }) {
      sync(event.operation)
    },
    onDragOver(event: { operation: DragOperation }) {
      sync(event.operation)
    },
    onDragEnd(event: DragEndEvent) {
      const current = session.current
      session.current = undefined
      if (current === undefined) return
      if (event.canceled) {
        current.cancel()
        return
      }
      sync(event.operation)
      current.commit() // → onEventChange, or rejected (the preview already showed why)
    },
  }
}

type DragDropProviderProps = Parameters<typeof DragDropProvider>[0]

function EventBlock(props: {
  readonly calendar: SchedulerCalendar
  readonly item: TimedEventLayout<Appointment>
}): ReactNode {
  const { calendar, item } = props
  const eventId = item.segment.event.id
  const { ref: moveRef } = useDraggable({
    id: `move:${item.segment.id}`,
    data: { kind: 'move', eventId },
  })
  const { ref: resizeRef } = useDraggable({
    id: `resize:${item.segment.id}`,
    data: { kind: 'resize', eventId },
  })
  const isDragging = calendar.getState().interactionPreview?.eventId === eventId
  return (
    <div
      ref={moveRef}
      className={isDragging ? 'event timed dragging' : 'event timed'}
      style={{
        top: item.startOffsetMinutes * pxPerMinute,
        height: item.durationMinutes * pxPerMinute,
        left: `${(item.column / item.columnCount) * 100}%`,
        width: `${(item.columnSpan / item.columnCount) * 100}%`,
      }}
    >
      {item.segment.event.original.title}
      {item.segment.continuesAfter ? null : <div ref={resizeRef} className="resize-handle" />}
    </div>
  )
}

function Column(props: {
  readonly calendar: SchedulerCalendar
  readonly column: TimeGridColumn
}): ReactNode {
  const { calendar, column } = props
  const { ref } = useDroppable({
    id: column.id,
    collisionDetector: pointerIntersection,
    data: { column } satisfies TargetData,
  })
  // The library's preview, positioned in this column (null when the drag is elsewhere).
  const preview = calendar.getPreviewInColumn(column)
  const time = (date: Date) => calendar.formatDateTime(date, { hour: 'numeric', minute: '2-digit' })
  return (
    <div ref={ref} className="column" style={{ height: column.durationMinutes * pxPerMinute }}>
      {column.slots.map((slot) => (
        <div
          key={slot.id}
          className="slot"
          style={{
            top: slot.offsetMinutes * pxPerMinute,
            height: slot.durationMinutes * pxPerMinute,
          }}
        />
      ))}
      {calendar.getTimedEventLayout(column).map((item) => (
        <EventBlock key={item.segment.id} calendar={calendar} item={item} />
      ))}
      {preview === null ? null : (
        <div
          className="preview"
          data-invalid={!preview.preview.valid || undefined}
          style={{
            top: preview.startOffsetMinutes * pxPerMinute,
            height: preview.durationMinutes * pxPerMinute,
          }}
        >
          {time(preview.preview.start)} – {time(preview.preview.end)}
          {preview.preview.reason === undefined ? null : <div>{preview.preview.reason}</div>}
        </div>
      )}
    </div>
  )
}

export function WeekSchedulerDnd(props: SchedulerProps): ReactNode {
  const calendar = useSchedulerCalendar(props)
  const dnd = useSessionDnd(calendar)
  const week = calendar.getWeekModel()
  // Localized weekday names from the model, never parsed out of a formatted date.
  const weekdays = calendar.getWeekdays()
  const columns = { gridTemplateColumns: `repeat(${week.days.length}, minmax(0, 1fr))` }

  return (
    <div className="scheduler">
      <div className="toolbar">
        <h2>{week.label}</h2>
        <button type="button" aria-label="Previous week" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next week" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div className="row" style={columns}>
        {week.days.map((day) => (
          <div key={day.id} className="day-header" data-today={day.isToday || undefined}>
            {weekdays.find((weekday) => weekday.weekday === day.fields.dayOfWeek)?.shortLabel}{' '}
            {day.label}
          </div>
        ))}
      </div>
      <DragDropProvider {...dnd}>
        <div className="row" style={columns}>
          {calendar.getTimeGrid().columns.map((column) => (
            <Column key={column.id} calendar={calendar} column={column} />
          ))}
        </div>
        {/* An invisible overlay of the source's size keeps dnd-kit's collision shape;
            the visible feedback is the calendar's snapped preview. */}
        <DragOverlay dropAnimation={null}>
          {(source) => {
            const rect = source.element?.getBoundingClientRect()
            return <div style={{ width: rect?.width ?? 0, height: rect?.height ?? 0 }} />
          }}
        </DragOverlay>
      </DragDropProvider>
    </div>
  )
}
