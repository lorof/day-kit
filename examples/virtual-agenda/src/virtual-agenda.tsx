import { eventsFeature, monthViewFeature, type EventModel } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useMemo, useRef, type ReactNode } from 'react'

export interface Appointment {
  readonly id: string
  readonly title: string
  readonly start: Date
  readonly end: Date
}

const dateEngine = createGregorianDateEngine()
const appointments = eventsFeature<Appointment>()
const features = [monthViewFeature, appointments] as const

export type Row =
  | { readonly kind: 'day'; readonly key: string; readonly date: Date }
  | { readonly kind: 'event'; readonly key: string; readonly event: EventModel<Appointment> }

const rowHeight = { day: 36, event: 44 } as const

function rowStart(row: Row): number {
  return row.kind === 'day' ? row.date.getTime() : row.event.start.getTime()
}

/**
 * The row to scroll to for `now`: the day header of the first event starting at or after `now`.
 * Rows are sorted by start (the library sorts events), so a binary search finds it.
 */
export function upcomingRow(rows: readonly Row[], now: number): number {
  let low = 0
  let high = rows.length
  while (low < high) {
    const middle = (low + high) >> 1
    const row = rows[middle]
    if (row !== undefined && rowStart(row) < now) low = middle + 1
    else high = middle
  }
  let index = Math.max(Math.min(low, rows.length - 1), 0)
  while (index > 0 && rows[index]?.kind !== 'day') index--
  return index
}

export function VirtualAgenda(props: {
  readonly events: readonly Appointment[]
  readonly timeZone: string
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    // The conventional { id, start, end } shape needs no accessors.
    events: props.events,
  })

  // Normalized, validated and sorted by the library (start, longer first, id), memoized on the
  // `events` reference: typing in an unrelated input does not redo this.
  const events = calendar.getEvents()
  const rows = useMemo(() => {
    const result: Row[] = []
    let previousDay = ''
    for (const event of events) {
      const { year, month, day } = calendar.getDateFields(event.start)
      const dayKey = `${year}-${month}-${day}`
      if (dayKey !== previousDay) {
        result.push({ kind: 'day', key: dayKey, date: event.start })
        previousDay = dayKey
      }
      result.push({ kind: 'event', key: event.id, event })
    }
    return result
  }, [calendar, events])

  const scroller = useRef<HTMLDivElement>(null)
  // React Compiler skips components using useVirtualizer (its API is not memoizable); fine here.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: (index) => rowHeight[rows[index]?.kind ?? 'event'],
    overscan: 8,
    initialRect: { width: 420, height: 640 },
  })
  const items = virtualizer.getVirtualItems()
  const time = (date: Date) => calendar.formatDateTime(date, { hour: 'numeric', minute: '2-digit' })
  const dayLabel = (date: Date) =>
    calendar.formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' })

  // The day of the topmost visible row, shown as a sticky header.
  let topDay: Date | undefined
  for (let index = items[0]?.index ?? 0; index >= 0; index--) {
    const row = rows[index]
    if (row?.kind === 'day') {
      topDay = row.date
      break
    }
  }

  return (
    <div>
      <div className="toolbar">
        <h2>{topDay === undefined ? 'Agenda' : dayLabel(topDay)}</h2>
        <button
          type="button"
          onClick={() => {
            virtualizer.scrollToIndex(upcomingRow(rows, Date.now()), {
              align: 'start',
            })
          }}
        >
          Now
        </button>
      </div>
      <div ref={scroller} className="scroller">
        <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
          {items.map((item) => {
            const row = rows[item.index]
            if (row === undefined) return null
            const style = { height: item.size, transform: `translateY(${item.start}px)` }
            if (row.kind === 'day') {
              return (
                <h3 key={row.key} className="row day" style={style}>
                  {dayLabel(row.date)}
                </h3>
              )
            }
            const { event } = row
            return (
              <div key={row.key} className="row event" style={style}>
                <span className="time">
                  {time(event.start)} – {time(event.end)}
                </span>
                {event.original.title}
              </div>
            )
          })}
        </div>
      </div>
      <p className="note" data-testid="rendered">
        Rendering {items.length} of {rows.length} rows ({events.length} events,{' '}
        {calendar.getEventIssues().length} rejected)
      </p>
    </div>
  )
}
