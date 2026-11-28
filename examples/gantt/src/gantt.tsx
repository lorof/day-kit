import {
  eventInteractionsFeature,
  eventsFeature,
  timelineFeature,
  type EventChangeProposal,
  type EventTiming,
  type InteractionSession,
  type TimelineScale,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { dependencyPath, ganttFeature, type TaskDependency } from '@day-kit/gantt'
import { useCalendar } from '@day-kit/react'
import { useRef, type PointerEvent, type ReactNode } from 'react'

/** Your task shape: { id, start, end, allDay } needs no accessors; the rest is read by options. */
export interface Task {
  readonly id: string
  readonly title: string
  readonly start: Date
  readonly end: Date
  readonly allDay: true
  /** The parent task (a phase). Parent dates roll up from their children. */
  readonly parent?: string
  readonly after?: readonly TaskDependency[]
}

/** One change to apply: the dragged task, then the tasks the cascade moved. */
export interface TaskChange {
  readonly eventId: string
  readonly proposed: EventTiming
}

const dateEngine = createTemporalDateEngine()
const tasks = eventsFeature<Task>()
const features = [
  timelineFeature,
  tasks,
  ganttFeature(tasks),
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
  /** Push successors later when a task moves. Off: broken dependencies are shown in red. */
  readonly cascade: boolean
  readonly onTasksChange: (changes: readonly TaskChange[]) => void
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
    getTaskParentId: (task) => task.parent,
    getTaskDependencies: (task) => task.after,
    onEventChange: (change) => {
      // The cascade is a proposal: apply it together with the change, or leave it.
      const follow = props.cascade ? calendar.planCascade(change) : []
      props.onTasksChange([change, ...follow])
    },
  })
  const timeline = calendar.getTimeline()
  const rows = calendar.getGanttRows()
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
  const clip = (date: Date) =>
    Math.min(Math.max(calendar.getTimelinePosition(date), 0), timeline.length)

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
          {rows.map((row) => (
            <div
              key={row.id}
              className="name"
              data-parent={row.hasChildren || undefined}
              style={{ height: rowHeight, paddingInlineStart: 10 + row.depth * 16 }}
            >
              {row.hasChildren ? (
                <button type="button" className="toggle" onClick={row.toggle}>
                  {row.isCollapsed ? '▸' : '▾'}
                </button>
              ) : null}
              {row.task.original.title}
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
            {rows.map((row) => {
              const from = calendar.getTimelinePosition(row.start)
              const to = calendar.getTimelinePosition(row.end)
              const visible = to > 0 && from < timeline.length
              const ghost = preview?.eventId === row.id ? preview : undefined
              const critical = calendar.getTaskSchedule(row.id)?.isCritical === true
              return (
                <div key={row.id} className="row" style={{ height: rowHeight }}>
                  {visible && row.hasChildren ? (
                    // A phase: its dates are its children's, so it is not dragged itself.
                    <div
                      className="summary"
                      style={{
                        insetInlineStart: clip(row.start) * unit,
                        width: (clip(row.end) - clip(row.start)) * unit,
                      }}
                    />
                  ) : null}
                  {visible && !row.hasChildren ? (
                    <div
                      className="bar"
                      data-critical={critical || undefined}
                      data-dragging={ghost === undefined ? undefined : true}
                      style={{
                        insetInlineStart: clip(row.start) * unit,
                        width: Math.max((clip(row.end) - clip(row.start)) * unit, 4),
                      }}
                      onPointerDown={(event) => {
                        start(event, row.id, 'move', positionAt(event) - from)
                      }}
                    >
                      <span>{row.task.original.title}</span>
                      <div
                        className="resize"
                        onPointerDown={(event) => {
                          start(event, row.id, 'end', 0)
                        }}
                      />
                    </div>
                  ) : null}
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
            <svg
              className="links"
              width={timeline.length * unit}
              height={rows.length * rowHeight}
              style={{ top: 2 * rowHeight }}
            >
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 8 4 L 0 8 z" fill="context-stroke" />
                </marker>
              </defs>
              {calendar.getDependencyLinks().map((link) => (
                <path
                  key={link.id}
                  className="link"
                  data-critical={link.isCritical || undefined}
                  data-violated={link.isViolated || undefined}
                  d={dependencyPath(link, { unitWidth: unit, rowHeight })}
                  markerEnd="url(#arrow)"
                />
              ))}
            </svg>
            {today < 0 || today > timeline.length ? null : (
              <div className="today" style={{ insetInlineStart: today * unit }} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
