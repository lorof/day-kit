import type { EventModel, EventTiming, StateChange } from '@day-kit/core'

/** finish-to-start, start-to-start, finish-to-finish, start-to-finish. */
export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF'

/** A predecessor of a task. */
export interface TaskDependency {
  /** The predecessor's id. */
  readonly taskId: string
  /** Default: `'FS'`. */
  readonly type?: DependencyType | undefined
  /** Days between the predecessor's edge and this task's edge; negative for overlap. Default: 0. */
  readonly lagDays?: number | undefined
}

export interface GanttOptions<TTask> {
  /** The parent task's id, for a task tree. Default: none (a flat list). */
  readonly getTaskParentId?: ((task: TTask) => string | null | undefined) | undefined
  /** The task's predecessors. Default: none. */
  readonly getTaskDependencies?:
    ((task: TTask) => readonly TaskDependency[] | undefined) | undefined
  readonly onCollapsedTaskIdsChange?:
    ((taskIds: readonly string[], change: StateChange) => void) | undefined
}

export interface GanttState {
  /** Tasks whose children are hidden. */
  readonly collapsedTaskIds: readonly string[]
}

/** A visible row of the task tree, in the order of your `events` array. */
export interface GanttRow<TTask> {
  readonly id: string
  /** Row index among the visible rows. */
  readonly index: number
  readonly depth: number
  readonly parentId: string | null
  readonly task: EventModel<TTask>
  readonly hasChildren: boolean
  readonly isCollapsed: boolean
  /** Start and end: the task's own, or rolled up from its descendants for a parent task. */
  readonly start: Date
  readonly end: Date
  readonly toggle: () => void
}

export type GanttIssueCode =
  'unknown-parent' | 'parent-cycle' | 'unknown-dependency' | 'self-dependency' | 'dependency-cycle'

export interface GanttIssue {
  readonly code: GanttIssueCode
  readonly taskId: string
  /** The other task involved (parent or predecessor), if any. */
  readonly relatedTaskId?: string | undefined
}

/** Scheduling facts of a task (critical path method on the current dates). */
export interface TaskSchedule {
  readonly taskId: string
  /** Total float: how many days the task can slip without delaying the project end. */
  readonly slackDays: number
  readonly isCritical: boolean
  /** The latest end that keeps the project end (and every successor) in place. */
  readonly latestEnd: Date
}

export interface DependencyViolation {
  readonly fromTaskId: string
  readonly toTaskId: string
  readonly type: DependencyType
  /** How many days the successor would have to move to satisfy the dependency. */
  readonly days: number
}

/** A follow-up change to another task, caused by moving or resizing one. */
export interface CascadeChange<TTask> {
  readonly eventId: string
  readonly event: EventModel<TTask>
  readonly original: TTask
  readonly previous: EventTiming
  readonly proposed: EventTiming
}

/** A dependency between two visible rows, for drawing an arrow. */
export interface DependencyLink {
  readonly id: string
  readonly fromTaskId: string
  readonly toTaskId: string
  readonly type: DependencyType
  readonly lagDays: number
  readonly fromRow: number
  readonly toRow: number
  /** Timeline positions of the two connected edges (`getTimelinePosition`). */
  readonly fromPosition: number
  readonly toPosition: number
  /** Which edge of each bar the arrow connects: `'end'` (right) or `'start'` (left). */
  readonly fromSide: 'start' | 'end'
  readonly toSide: 'start' | 'end'
  readonly isViolated: boolean
  /** Both tasks are critical and the dependency is tight. */
  readonly isCritical: boolean
}

export interface GanttApi<TTask> {
  readonly getGanttRows: () => readonly GanttRow<TTask>[]
  readonly getGanttIssues: () => readonly GanttIssue[]
  readonly getTaskSchedule: (taskId: string) => TaskSchedule | undefined
  readonly getDependencyViolations: () => readonly DependencyViolation[]
  readonly getDependencyLinks: () => readonly DependencyLink[]
  /**
   * The changes to other tasks that a change implies: successors pushed later so every dependency
   * holds, and the children of a moved parent task. Apply them with the change itself, or not.
   */
  readonly planCascade: (change: {
    readonly eventId: string
    readonly proposed: EventTiming
  }) => readonly CascadeChange<TTask>[]
  readonly setTaskCollapsed: (taskId: string, collapsed: boolean) => void
  readonly toggleTask: (taskId: string) => void
}
