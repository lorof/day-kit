/** Data attached to dnd-kit draggables and droppables (parsed defensively: dnd-kit types it loosely). */

export type DragSourceData =
  | {
      readonly kind: 'event-move'
      readonly eventId: string
      /** Time-grid drags show the snapped mirror instead of a chip under the pointer. */
      readonly surface: 'time-grid' | 'row'
    }
  | { readonly kind: 'event-resize'; readonly eventId: string; readonly edge: 'start' | 'end' }

export type DropTargetData =
  | {
      readonly kind: 'time-column'
      readonly start: Date
      readonly end: Date
      readonly pxPerMinute: number
    }
  | { readonly kind: 'day'; readonly date: Date; readonly allDay: boolean }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function parseSource(value: unknown): DragSourceData | undefined {
  if (!isRecord(value) || typeof value['eventId'] !== 'string') return undefined
  if (value['kind'] === 'event-move') {
    return {
      kind: 'event-move',
      eventId: value['eventId'],
      surface: value['surface'] === 'time-grid' ? 'time-grid' : 'row',
    }
  }
  if (value['kind'] === 'event-resize' && (value['edge'] === 'start' || value['edge'] === 'end')) {
    return { kind: 'event-resize', eventId: value['eventId'], edge: value['edge'] }
  }
  return undefined
}

export function parseTarget(value: unknown): DropTargetData | undefined {
  if (!isRecord(value)) return undefined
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
  if (value['kind'] === 'day' && value['date'] instanceof Date) {
    return { kind: 'day', date: value['date'], allDay: value['allDay'] === true }
  }
  return undefined
}
