# @day-kit/gantt

Gantt chart logic on top of [`@day-kit/core`](https://github.com/lorof/day-kit/tree/main/packages/core#readme)'s
timeline. It is headless and framework-agnostic: it works with any adapter or with none.

```sh
npm install @day-kit/core @day-kit/gantt
```

Tasks are ordinary events. `ganttFeature(events)` adds:

- **A task tree.** `getTaskParentId` nests tasks, and parent dates roll up from their children.
  `getGanttRows()` returns the visible rows in the order of your `events` array, with `depth`,
  `hasChildren` and `toggle()`. Collapsing is the `collapsedTaskIds` state slice, which can be
  controlled, uncontrolled or initial like any other slice.
- **Dependencies.** `getTaskDependencies` returns `{ taskId, type?, lagDays? }` with the types
  `FS` (the default), `SS`, `FF` and `SF`. A negative lag means overlap.
- **Validation.** `getGanttIssues()` reports unknown parents, parent cycles, unknown dependencies,
  self-dependencies and dependency cycles. Nothing is repaired silently, and every task stays
  visible.
- **The critical path.** `getTaskSchedule(id)` returns `slackDays`, `isCritical` and `latestEnd`,
  computed on the current dates.
- **Violations.** `getDependencyViolations()` lists the dependencies that do not hold and by how
  many days.
- **Cascading reschedules as proposals.** `planCascade({ eventId, proposed })` returns the other
  tasks that would have to move: later successors, and the children of a moved parent. Apply the
  proposals together with the change, or not at all. Your data stays yours.
- **Dependency arrows.** `getDependencyLinks()` returns links between the visible rows, anchored on
  timeline positions. The pure utilities `dependencyPath(link, options)` (an SVG `d` string) and
  `dependencyPoints(link, options)` (corner points for canvas) take `unitWidth`, `rowHeight`, `gap`
  and `radius`, plus `mirror` for right-to-left layouts.

Durations count civil days, so a 23- or 25-hour DST day is still one day. This works in every
calendar system and with day adjustments, because the axis is the core timeline.

```ts
import { createCalendar, eventsFeature, timelineFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { dependencyPath, ganttFeature, type TaskDependency } from '@day-kit/gantt'

interface Task {
  id: string
  start: Date
  end: Date
  parent?: string
  after?: TaskDependency[]
}

const tasks = eventsFeature<Task>()
const calendar = createCalendar({
  dateEngine: createGregorianDateEngine(),
  features: [timelineFeature, tasks, ganttFeature(tasks)],
  initialState: { view: 'timeline' },
  events: plan,
  getTaskParentId: (task) => task.parent,
  getTaskDependencies: (task) => task.after,
})

for (const row of calendar.getGanttRows()) {
  // row.depth, row.start, row.end, calendar.getTaskSchedule(row.id)?.isCritical
}
const arrows = calendar
  .getDependencyLinks()
  .map((link) => dependencyPath(link, { unitWidth: 32, rowHeight: 28 }))

// After a drag: apply the change and, if you want, the cascade it implies.
const follow = calendar.planCascade({ eventId: 'design', proposed: { start, end, allDay: true } })
```

Working days and holidays are not modelled yet: a lag of 2 days is 2 calendar days.
