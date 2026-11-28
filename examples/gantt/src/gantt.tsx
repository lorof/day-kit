import {
  eventInteractionsFeature,
  eventsFeature,
  timelineFeature,
  timelineLayoutFeature,
  type EventChangeProposal,
  type InteractionSession,
  type TimelineScale,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'
import { useRef, type PointerEvent, type ReactNode } from 'react'

/** Your task shape: { id, start, end, allDay } needs no accessors. */
export interface Task {
  readonly id: string
  readonly title: string
  readonly start: Date
  readonly end: Date
  readonly allDay: true
}

const dateEngine = createTemporalDateEngine()
const tasks = eventsFeature<Task>()
const features = [
  timelineFeature,
  tasks,
  timelineLayoutFeature(tasks),
  eventInteractionsFeature(tasks),
] as const

/** Pixels per axis unit (a civil day): wide days, narrow months. */
const dayWidth: Record<TimelineScale, number> = { hour: 40, day: 36, week: 12, month: 4 }
const rowHeight = 36

type Session = InteractionSession<EventChangeProposal<Task>>

export function Gantt(props: {
  readonly tasks: readonly Task[]
  readonly scale: Exclude<TimelineScale, 'hour'>
  readonly timeZone: string
  readonly onTaskChange: (change: EventChangeProposal<Task>) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    initialState: { view: 'timeline' },
    timelineScale: props.scale,
    timelineLength: { day: 42, week: 16, month: 12 }[props.scale],
    events: props.tasks,
    onEventChange: props.onTaskChange,
  })
  const timeline = calendar.getTimeline()
  const unit = dayWidth[props.scale]
  const axis = useRef<HTMLDivElement>(null)
  const drag = useRef<{ session: Session; grab: number } | undefined>(undefined)

  /** The axis position under the pointer, in days. */
  const positionAt = (event: PointerEvent) =>
    (event.clientX - (axis.current?.getBoundingClientRect().left ?? 0)) / unit

  function start(event: PointerEvent, taskId: string, edge: 'move' | 'end', grab: number) {
    const session =
      edge === 'move' ? calendar.beginEventMove(taskId) : calendar.beginEventResize(taskId, 'end')
    if (session === undefined) return
    event.currentTarget.setPointerCapture(event.pointerId)
    event.stopPropagation()
    drag.current = { session, grab }
  }

  function move(event: PointerEvent) {
    const current = drag.current
    if (current === undefined) return
    // Days, not instants: tasks are all-day, so the session keeps whole days and the duration.
    const day = calendar.getTimelineInstant(positionAt(event) - current.grab)
    current.session.update({ day, allDay: true })
  }

  function end() {
    drag.current?.session.commit()
    drag.current = undefined
  }

  const preview = calendar.getState().interactionPreview
  const today = calendar.getTimelinePosition(new Date())

  return (
    <div className="gantt">
      <div className="toolbar">
        <h2>{timeline.label}</h2>
        <button type="button" onClick={calendar.today}>
          Today
        </button>
        <button type="button" aria-label="Previous" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div className="frame">
        <div className="names">
          <div className="header-cell" style={{ height: 2 * rowHeight }} />
          {props.tasks.map((task) => (
            <div key={task.id} className="name" style={{ height: rowHeight }}>
              {task.title}
            </div>
          ))}
        </div>
        <div className="scroll">
          <div
            ref={axis}
            className="axis"
            style={{ width: timeline.length * unit }}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={() => {
              drag.current?.session.cancel()
              drag.current = undefined
            }}
          >
            <div className="band" style={{ height: rowHeight }}>
              {timeline.groups.map((group) => (
                <div
                  key={group.id}
                  className="band-cell"
                  style={{ insetInlineStart: group.position * unit, width: group.size * unit }}
                >
                  {group.label}
                </div>
              ))}
            </div>
            <div className="band" style={{ height: rowHeight }}>
              {timeline.ticks.map((tick) => (
                <div
                  key={tick.id}
                  className="band-cell tick"
                  data-current={tick.isCurrent || undefined}
                  data-weekend={tick.day?.isWeekend || undefined}
                  style={{ insetInlineStart: tick.position * unit, width: tick.size * unit }}
                >
                  {tick.label}
                </div>
              ))}
            </div>
            {props.tasks.map((task) => {
              // One task per row: lay out just this task.
              const [bar] = calendar.getTimelineLayout({
                filter: (event) => event.id === task.id,
              }).placements
              const ghost = preview?.eventId === task.id ? preview : undefined
              return (
                <div key={task.id} className="row" style={{ height: rowHeight }}>
                  {bar === undefined ? null : (
                    <div
                      className="bar"
                      data-dragging={ghost === undefined ? undefined : true}
                      style={{
                        insetInlineStart: bar.startPosition * unit,
                        width: Math.max((bar.endPosition - bar.startPosition) * unit, 4),
                      }}
                      onPointerDown={(event) => {
                        start(event, task.id, 'move', positionAt(event) - bar.startPosition)
                      }}
                    >
                      <span>{task.title}</span>
                      <div
                        className="resize"
                        onPointerDown={(event) => {
                          start(event, task.id, 'end', 0)
                        }}
                      />
                    </div>
                  )}
                  {ghost === undefined ? null : (
                    <div
                      className="ghost"
                      data-invalid={!ghost.valid || undefined}
                      style={{
                        insetInlineStart: calendar.getTimelinePosition(ghost.start) * unit,
                        width:
                          (calendar.getTimelinePosition(ghost.end) -
                            calendar.getTimelinePosition(ghost.start)) *
                          unit,
                      }}
                    />
                  )}
                </div>
              )
            })}
            {today < 0 || today > timeline.length ? null : (
              <div className="today" style={{ insetInlineStart: today * unit }} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
