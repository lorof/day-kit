import type { EventChangeProposal, InteractionPosition, InteractionSession } from '@day-kit/core'
import type { DragDropProvider, DragEndEvent } from '@dnd-kit/react'
import { PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom'
import { useRef, type ComponentProps } from 'react'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { parseSource, parseTarget } from '../utils/drag-data'
import type { PlaygroundEvent } from '../utils/playground-event'

type ProviderProps = ComponentProps<typeof DragDropProvider>
type Session = InteractionSession<EventChangeProposal<PlaygroundEvent>>
type DragOperation = DragEndEvent['operation']

const sensors = [
  PointerSensor.configure({
    // Short clicks stay clicks (select an event); dragging starts after 4px.
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 4 })],
  }),
]

function pointerY(event: Event | null): number | undefined {
  return event instanceof PointerEvent ? event.clientY : undefined
}

/**
 * Maps dnd-kit drag operations onto calendar interaction sessions: dnd-kit handles pointers,
 * capture and auto-scroll; the library handles snapping, DST, validation and the preview.
 */
export function useCalendarDnd(
  calendar: PlaygroundCalendar,
): Pick<ProviderProps, 'sensors' | 'onDragStart' | 'onDragMove' | 'onDragOver' | 'onDragEnd'> {
  const sessionRef = useRef<Session | undefined>(undefined)

  function positionFor(
    target: unknown,
    element: Element | undefined,
    clientY: number,
  ): InteractionPosition | undefined {
    const data = parseTarget(target)
    if (data === undefined) return undefined
    if (data.kind === 'day') return { day: data.date, allDay: data.allDay }
    if (element === undefined) return undefined
    const offsetMinutes = (clientY - element.getBoundingClientRect().top) / data.pxPerMinute
    return { instant: calendar.getTimeGridInstant(data, offsetMinutes) }
  }

  function syncPosition(operation: DragOperation): void {
    const target = operation.target
    if (sessionRef.current === undefined || target === null) return
    const position = positionFor(target.data, target.element, operation.position.current.y)
    if (position !== undefined) sessionRef.current.update(position)
  }

  return {
    sensors,
    onDragStart(event) {
      const source = parseSource(event.operation.source?.data)
      if (source === undefined) return
      if (source.kind === 'event-resize') {
        sessionRef.current = calendar.beginEventResize(source.eventId, source.edge)
        return
      }
      // Keep the grabbed point of a timed event under the pointer.
      const element = event.operation.source?.element
      const clientY = pointerY(event.operation.activatorEvent)
      const pxPerMinute = Number(
        element instanceof HTMLElement ? element.dataset['pxPerMinute'] : undefined,
      )
      const grabOffsetMinutes =
        element !== undefined && clientY !== undefined && pxPerMinute > 0
          ? (clientY - element.getBoundingClientRect().top) / pxPerMinute
          : 0
      sessionRef.current = calendar.beginEventMove(source.eventId, { grabOffsetMinutes })
    },
    // The target can change after a move event (collisions are recomputed), so the session is
    // updated on moves, on target changes and once more right before committing.
    onDragMove(event) {
      syncPosition(event.operation)
    },
    onDragOver(event) {
      syncPosition(event.operation)
    },
    onDragEnd(event) {
      const session = sessionRef.current
      if (session === undefined) return
      if (event.canceled) {
        sessionRef.current = undefined
        session.cancel()
        return
      }
      syncPosition(event.operation)
      sessionRef.current = undefined
      session.commit()
    },
  }
}
