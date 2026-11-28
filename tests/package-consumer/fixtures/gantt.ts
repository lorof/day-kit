// Gantt: timeline, events and the gantt package, with dependency arrows.
import { createCalendar, eventsFeature, timelineFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { dependencyPath, ganttFeature, type TaskDependency } from '@day-kit/gantt'

interface Task {
  readonly id: string
  readonly start: Date
  readonly end: Date
  readonly after?: readonly TaskDependency[]
}

const tasks = eventsFeature<Task>()
const calendar = createCalendar({
  dateEngine: createGregorianDateEngine(),
  features: [timelineFeature, tasks, ganttFeature(tasks)],
  events: [
    { id: 'a', start: new Date('2026-06-01T00:00:00Z'), end: new Date('2026-06-03T00:00:00Z') },
    {
      id: 'b',
      start: new Date('2026-06-03T00:00:00Z'),
      end: new Date('2026-06-05T00:00:00Z'),
      after: [{ taskId: 'a' }],
    },
  ],
  getTaskDependencies: (task) => task.after,
  initialState: { date: new Date('2026-06-01T12:00:00Z'), view: 'timeline' },
})
export const paths: string[] = calendar
  .getDependencyLinks()
  .map((link) => dependencyPath(link, { unitWidth: 32, rowHeight: 28 }))
export const critical: boolean = calendar.getTaskSchedule('a')?.isCritical ?? false
