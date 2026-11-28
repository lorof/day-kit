import type { EventChangeProposal, InteractionPosition, InteractionSession } from '@day-kit/core'
import { PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom'
import { DragOverlay, type DragDropProvider, type DragEndEvent } from '@dnd-kit/react'
import { useRef, type ComponentProps, type ReactNode } from 'react'
import type {
  CalendarEvent,
  EventCalendarInstance,
} from '@/registry/day-kit/event-calendar/use-event-calendar'

/** What draggables carry: an event to move, or the edge of one to resize. */
export type DragSource =
  | { readonly kind: 'move'; readonly eventId: string }
  | { readonly kind: 'resize'; readonly eventId: string }

/** What drop targets carry: a time-grid column (by minute) or a day cell (by day). */
export type DropTarget =
  | {
      readonly kind: 'time-column'
      readonly start: Date
      readonly end: Date
      readonly pxPerMinute: number
    }
  | { readonly kind: 'day'; readonly date: Date; readonly allDay: boolean }

type ProviderProps = ComponentProps<typeof DragDropProvider>
type Session = InteractionSession<EventChangeProposal<CalendarEvent>>
type DragOperation = DragEndEvent['operation']

const sensors = [
  PointerSensor.configure({
    // Short clicks stay clicks; a drag starts after the pointer moves 4px.
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 4 })],
  }),
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function asSource(value: unknown): DragSource | undefined {
  if (!isRecord(value) || typeof value['eventId'] !== 'string') return undefined
  if (value['kind'] === 'move' || value['kind'] === 'resize') {
    return { kind: value['kind'], eventId: value['eventId'] }
  }
  return undefined
}

function asTarget(value: unknown): DropTarget | undefined {
  if (!isRecord(value)) return undefined
  if (value['kind'] === 'day' && value['date'] instanceof Date) {
    return { kind: 'day', date: value['date'], allDay: value['allDay'] === true }
  }
  if (
    value['kind'] === 'time-column' &&
    value['start'] instanceof Date &&
    value['end'] instanceof Date &&
    typeof value['pxPerMinute'] === 'number'
  ) {
    return {
      kind: 'time-column',
      start: value['start'],
      end: value['end'],
      pxPerMinute: value['pxPerMinute'],
    }
  }
  return undefined
}

/**
 * dnd-kit handles pointers, capture and auto-scroll; day-kit's interaction sessions turn "this
 * minute in this column" or "this day" into a snapped, validated proposal with a live preview.
 */
export function useEventDnd(
  calendar: EventCalendarInstance,
): Pick<ProviderProps, 'sensors' | 'onDragStart' | 'onDragMove' | 'onDragOver' | 'onDragEnd'> {
  const sessionRef = useRef<Session | undefined>(undefined)

  function positionFor(operation: DragOperation): InteractionPosition | undefined {
    const target = asTarget(operation.target?.data)
    if (target === undefined) return undefined
    if (target.kind === 'day') return { day: target.date, allDay: target.allDay }
    const element = operation.target?.element
    if (element === undefined) return undefined
    const offsetMinutes =
      (operation.position.current.y - element.getBoundingClientRect().top) / target.pxPerMinute
    return { instant: calendar.getTimeGridInstant(target, offsetMinutes) }
  }

  function sync(operation: DragOperation): void {
    const position = positionFor(operation)
    if (sessionRef.current !== undefined && position !== undefined) {
      sessionRef.current.update(position)
    }
  }

  return {
    sensors,
    onDragStart(event) {
      const source = asSource(event.operation.source?.data)
      if (source === undefined) return
      if (source.kind === 'resize') {
        sessionRef.current = calendar.beginEventResize(source.eventId, 'end')
        return
      }
      // Keep the grabbed point of a timed event under the pointer.
      const element = event.operation.source?.element
      const pointer = event.operation.activatorEvent
      const pxPerMinute = Number(
        element instanceof HTMLElement ? element.dataset['pxPerMinute'] : undefined,
      )
      const grabOffsetMinutes =
        element !== undefined && pointer instanceof PointerEvent && pxPerMinute > 0
          ? (pointer.clientY - element.getBoundingClientRect().top) / pxPerMinute
          : 0
      sessionRef.current = calendar.beginEventMove(source.eventId, { grabOffsetMinutes })
    },
    // The target can change after a move, so sync on moves, on target changes and before commit.
    onDragMove(event) {
      sync(event.operation)
    },
    onDragOver(event) {
      sync(event.operation)
    },
    onDragEnd(event) {
      const session = sessionRef.current
      sessionRef.current = undefined
      if (session === undefined) return
      if (event.canceled) {
        session.cancel()
        return
      }
      sync(event.operation)
      session.commit()
    },
  }
}

/**
 * An invisible overlay of the dragged element's size keeps dnd-kit's collision shape; the visible
 * feedback is the calendar's own snapped preview.
 */
export function EventDragOverlay(): ReactNode {
  return (
    <DragOverlay dropAnimation={null}>
      {(source) => {
        const rect = source.element?.getBoundingClientRect()
        return <div style={{ width: rect?.width ?? 0, height: rect?.height ?? 0 }} />
      }}
    </DragOverlay>
  )
}
