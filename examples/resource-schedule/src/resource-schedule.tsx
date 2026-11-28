import { eventsFeature, timelineFeature, timelineLayoutFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

export interface Booking {
  readonly id: string
  readonly title: string
  readonly room: string
  readonly start: Date
  readonly end: Date
}

const dateEngine = createGregorianDateEngine()
const bookings = eventsFeature<Booking>()
const features = [timelineFeature, bookings, timelineLayoutFeature(bookings)] as const

const hourWidth = 64
const laneHeight = 28

/** Rows are resources: the library has no notion of rooms, a filter picks each row's events. */
export function ResourceSchedule(props: {
  readonly rooms: readonly string[]
  readonly bookings: readonly Booking[]
  readonly timeZone: string
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    initialState: { view: 'timeline' },
    timelineScale: 'hour', // one day of real hours: 23 or 25 on DST days
    events: props.bookings,
  })
  const timeline = calendar.getTimeline()
  const now = calendar.getTimelinePosition(new Date())

  return (
    <div>
      <div className="toolbar">
        <h2>{timeline.groups[0]?.label}</h2>
        <button type="button" onClick={calendar.today}>
          Today
        </button>
        <button type="button" aria-label="Previous day" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next day" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div className="frame">
        <div className="names">
          <div className="header-cell" style={{ height: 36 }} />
          {props.rooms.map((room) => {
            const { laneCount } = calendar.getTimelineLayout({
              filter: (event) => event.original.room === room,
            })
            return (
              <div
                key={room}
                className="name"
                style={{ height: Math.max(laneCount, 1) * laneHeight + 8 }}
              >
                {room}
              </div>
            )
          })}
        </div>
        <div className="scroll">
          <div className="axis" style={{ width: timeline.length * hourWidth }}>
            <div className="band" style={{ height: 36 }}>
              {timeline.ticks.map((tick) => (
                <div
                  key={tick.id}
                  className="band-cell tick"
                  style={{
                    insetInlineStart: tick.position * hourWidth,
                    width: tick.size * hourWidth,
                  }}
                >
                  {tick.label}
                </div>
              ))}
            </div>
            {props.rooms.map((room) => {
              const layout = calendar.getTimelineLayout({
                filter: (event) => event.original.room === room,
              })
              return (
                <div
                  key={room}
                  className="row"
                  style={{ height: Math.max(layout.laneCount, 1) * laneHeight + 8 }}
                >
                  {layout.placements.map((placement) => (
                    <div
                      key={placement.id}
                      className="bar"
                      title={`${calendar.formatDateTime(placement.event.start, { timeStyle: 'short' })} – ${calendar.formatDateTime(placement.event.end, { timeStyle: 'short' })}`}
                      style={{
                        insetInlineStart: placement.startPosition * hourWidth,
                        width: (placement.endPosition - placement.startPosition) * hourWidth,
                        top: 4 + placement.lane * laneHeight,
                        height: laneHeight - 4,
                        bottom: 'auto',
                      }}
                    >
                      {placement.event.original.title}
                    </div>
                  ))}
                </div>
              )
            })}
            {now < 0 || now > timeline.length ? null : (
              <div className="today" style={{ insetInlineStart: now * hourWidth }} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
