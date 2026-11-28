import { DragOverlay } from '@dnd-kit/react'
import type { ReactNode } from 'react'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { parseSource } from '../utils/drag-data'
import { EventChip } from './event-chip'

/** Feedback under the pointer: a chip for day rows; an invisible shape for the time grid. */
export function DragOverlayChip(props: { readonly calendar: PlaygroundCalendar }): ReactNode {
  return (
    <DragOverlay dropAnimation={null}>
      {(source) => {
        const data = parseSource(source.data)
        if (data?.kind !== 'event-move') return null
        // Time grid: an invisible overlay of the source's size keeps dnd-kit's collision shape;
        // the visible feedback is the calendar's snapped preview (PreviewMirror).
        if (data.surface === 'time-grid') {
          const rect = source.element?.getBoundingClientRect()
          return <div style={{ width: rect?.width ?? 0, height: rect?.height ?? 0 }} />
        }
        const event = props.calendar.getEvent(data.eventId)
        if (event === undefined) return null
        return <EventChip event={event} isSelected={false} className="w-40 opacity-90 shadow-lg" />
      }}
    </DragOverlay>
  )
}
