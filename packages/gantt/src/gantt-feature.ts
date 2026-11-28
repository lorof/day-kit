import {
  defineFeature,
  timelineFeature,
  type CalendarContext,
  type CalendarFeature,
  type EventModel,
  type EventsFeatureTypes,
  type StateSliceDefinition,
  type StaticFeatureTypes,
} from '@day-kit/core'
import { createDayNumbers, type DayNumbers } from './day-numbers'
import type {
  CascadeChange,
  DependencyLink,
  GanttApi,
  GanttIssue,
  GanttOptions,
  GanttRow,
  GanttState,
  TaskDependency,
} from './gantt-types'
import {
  buildDependencyGraph,
  cascade,
  computeSlack,
  dependencyGap,
  epsilon,
  findViolations,
  type Dates,
  type DependencyGraph,
  type Slack,
} from './schedule'
import { buildTaskTree, descendantsOf, type TaskNode, type TaskTree } from './task-tree'

export type GanttFeatureTypes<TTask> = StaticFeatureTypes<{
  options: GanttOptions<TTask>
  state: GanttState
  api: GanttApi<TTask>
}>

const collapsedSlice: StateSliceDefinition<
  readonly string[],
  readonly string[],
  GanttOptions<unknown>
> = {
  key: 'collapsedTaskIds',
  getInitial: () => [],
  decode: (value) => value,
  encode: (value) => value,
  equals: (a, b) => a.length === b.length && a.every((id, index) => id === b[index]),
  isPublicEqual: (a, b) =>
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((id, index) => id === b[index]),
  notify(value, change, options) {
    options.onCollapsedTaskIdsChange?.(value, change)
  },
}

const noDependencies: readonly TaskDependency[] = []

interface GanttModel<TTask> {
  readonly days: DayNumbers
  readonly tree: TaskTree<TTask>
  readonly graph: DependencyGraph
  readonly dates: ReadonlyMap<string, Dates>
  readonly slack: ReadonlyMap<string, Slack>
  readonly issues: readonly GanttIssue[]
}

/**
 * A Gantt chart on the timeline: a task tree with rolled-up parent dates and collapsing,
 * dependencies (FS, SS, FF, SF with lag), the critical path, dependency violations, cascading
 * reschedules as proposals, and dependency links for arrows. Tasks are the events of `events`.
 */
export function ganttFeature<TTask>(
  events: CalendarFeature<EventsFeatureTypes<TTask>>,
): CalendarFeature<GanttFeatureTypes<TTask>> {
  return defineFeature<GanttFeatureTypes<TTask>>({
    name: 'gantt',
    dependencies: [events, timelineFeature],
    slices: [collapsedSlice],
    createApi: (context) => createGanttApi(context, events),
  })
}

function createGanttApi<TTask>(
  context: CalendarContext<GanttOptions<TTask>>,
  events: CalendarFeature<EventsFeatureTypes<TTask>>,
): GanttApi<TTask> {
  const getModel = (): GanttModel<TTask> => {
    const options = context.getOptions() as GanttOptions<TTask> & {
      readonly events?: readonly TTask[]
    }
    const tasks = context.getFeatureApi(events).getEvents()
    const settings = context.getSettings()
    return context.memo(
      'gantt:model',
      [tasks, options.events, options.getTaskParentId, options.getTaskDependencies, settings],
      () => {
        const days = createDayNumbers(context)
        // Rows follow the consumer's array, not the start-sorted event models.
        const position = new Map((options.events ?? []).map((task, index) => [task, index]))
        const ordered = [...tasks].sort(
          (a, b) => (position.get(a.original) ?? 0) - (position.get(b.original) ?? 0),
        )
        const parentOf = options.getTaskParentId ?? (() => null)
        const tree = buildTaskTree(ordered, parentOf, days.toDays)
        const dependenciesOf = options.getTaskDependencies
        const graph = buildDependencyGraph(
          ordered.map((task) => task.id),
          (id) => {
            const task = tree.byId.get(id)?.task
            if (task === undefined || dependenciesOf === undefined) return noDependencies
            return dependenciesOf(task.original) ?? noDependencies
          },
        )
        const dates = new Map([...tree.byId].map(([id, node]) => [id, datesOf(node)]))
        return {
          days,
          tree,
          graph,
          dates,
          slack: computeSlack(graph, dates),
          issues: [...tree.issues, ...graph.issues],
        }
      },
    )
  }

  const getCollapsed = (): readonly string[] =>
    context.getSliceValue('collapsedTaskIds') as readonly string[]

  const setTaskCollapsed = (taskId: string, collapsed: boolean): void => {
    const current = getCollapsed()
    if (current.includes(taskId) === collapsed) return
    const next = collapsed ? [...current, taskId] : current.filter((id) => id !== taskId)
    context.updateSlices({ collapsedTaskIds: next }, collapsed ? 'collapse-task' : 'expand-task')
  }
  const toggleTask = (taskId: string): void => {
    setTaskCollapsed(taskId, !getCollapsed().includes(taskId))
  }

  const getGanttRows = (): readonly GanttRow<TTask>[] => {
    const model = getModel()
    const collapsed = getCollapsed()
    return context.memo('gantt:rows', [model, collapsed], () => {
      const hidden = new Set(collapsed)
      const rows: GanttRow<TTask>[] = []
      const visit = (node: TaskNode<TTask>, depth: number, parentId: string | null): void => {
        const id = node.task.id
        const isCollapsed = hidden.has(id) && node.children.length > 0
        rows.push({
          id,
          index: rows.length,
          depth,
          parentId,
          task: node.task,
          hasChildren: node.children.length > 0,
          isCollapsed,
          start: model.days.toDate(node.start),
          end: model.days.toDate(node.end),
          toggle: () => {
            toggleTask(id)
          },
        })
        if (isCollapsed) return
        for (const child of node.children) visit(child, depth + 1, id)
      }
      for (const root of model.tree.roots) visit(root, 0, null)
      return rows
    })
  }

  const getDependencyViolations = () => {
    const model = getModel()
    return context.memo('gantt:violations', [model], () => findViolations(model.graph, model.dates))
  }

  const getTaskSchedule = (taskId: string) => {
    const model = getModel()
    const slack = model.slack.get(taskId)
    if (slack === undefined) return undefined
    return {
      taskId,
      slackDays: slack.slackDays,
      isCritical: slack.slackDays <= epsilon,
      latestEnd: model.days.toDate(slack.latestEnd),
    }
  }

  const getDependencyLinks = (): readonly DependencyLink[] => {
    const model = getModel()
    const rows = getGanttRows()
    const timeline = context.getFeatureApi(timelineFeature)
    const axis = timeline.getTimeline()
    return context.memo('gantt:links', [model, rows, axis], () => {
      const rowById = new Map(rows.map((row) => [row.id, row]))
      const links: DependencyLink[] = []
      for (const edge of model.graph.edges) {
        const fromRow = rowById.get(edge.from)
        const toRow = rowById.get(edge.to)
        const from = model.dates.get(edge.from)
        const to = model.dates.get(edge.to)
        if (fromRow === undefined || toRow === undefined || from === undefined || to === undefined)
          continue
        const fromSide = edge.type === 'FS' || edge.type === 'FF' ? 'end' : 'start'
        const toSide = edge.type === 'FS' || edge.type === 'SS' ? 'start' : 'end'
        const gap = dependencyGap(edge, from, to)
        const critical = (id: string) => (model.slack.get(id)?.slackDays ?? Infinity) <= epsilon
        links.push({
          id: `${edge.from}->${edge.to}`,
          fromTaskId: edge.from,
          toTaskId: edge.to,
          type: edge.type,
          lagDays: edge.lagDays,
          fromRow: fromRow.index,
          toRow: toRow.index,
          fromPosition: timeline.getTimelinePosition(
            fromSide === 'end' ? fromRow.end : fromRow.start,
          ),
          toPosition: timeline.getTimelinePosition(toSide === 'end' ? toRow.end : toRow.start),
          fromSide,
          toSide,
          isViolated: gap < -epsilon,
          isCritical: Math.abs(gap) <= epsilon && critical(edge.from) && critical(edge.to),
        })
      }
      return links
    })
  }

  const planCascade: GanttApi<TTask>['planCascade'] = ({ eventId, proposed }) => {
    const model = getModel()
    const changedNode = model.tree.byId.get(eventId)
    if (changedNode === undefined) return []
    const dates = new Map(model.dates)
    const parents = new Map<string, TaskNode<TTask>>()
    for (const node of model.tree.byId.values()) {
      for (const child of node.children) parents.set(child.task.id, node)
    }
    const rollUpFrom = (node: TaskNode<TTask>): void => {
      for (let parent = parents.get(node.task.id); parent !== undefined;) {
        const children = parent.children.flatMap((child) => dates.get(child.task.id) ?? [])
        dates.set(parent.task.id, {
          start: Math.min(...children.map((child) => child.start)),
          end: Math.max(...children.map((child) => child.end)),
        })
        parent = parents.get(parent.task.id)
      }
    }
    const shift = (taskId: string, days: number): void => {
      const node = model.tree.byId.get(taskId)
      if (node === undefined) return
      for (const each of descendantsOf(node)) {
        const own = dates.get(each.task.id)
        if (own !== undefined)
          dates.set(each.task.id, { start: own.start + days, end: own.end + days })
      }
      rollUpFrom(node)
    }

    // Apply the change: a leaf takes the proposed dates, a parent moves its subtree by the start delta.
    const proposedStart = model.days.toDays(proposed.start)
    if (changedNode.children.length === 0) {
      dates.set(eventId, { start: proposedStart, end: model.days.toDays(proposed.end) })
      rollUpFrom(changedNode)
    } else {
      shift(eventId, proposedStart - changedNode.start)
    }

    // The changed task, its subtree and its ancestors stay where the user put them.
    const locked = new Set(descendantsOf(changedNode).map((node) => node.task.id))
    for (
      let parent = parents.get(eventId);
      parent !== undefined;
      parent = parents.get(parent.task.id)
    )
      locked.add(parent.task.id)
    cascade(model.graph, {
      getDates: (id) => dates.get(id),
      shift,
      isLocked: (id) => locked.has(id),
    })

    const changes: CascadeChange<TTask>[] = []
    for (const [id, node] of model.tree.byId) {
      if (id === eventId) continue
      const before = model.dates.get(id)
      const after = dates.get(id)
      if (before === undefined || after === undefined) continue
      if (
        Math.abs(after.start - before.start) <= epsilon &&
        Math.abs(after.end - before.end) <= epsilon
      )
        continue
      changes.push(changeOf(node.task, after, model.days))
    }
    return changes
  }

  return {
    getGanttRows,
    getGanttIssues: () => getModel().issues,
    getTaskSchedule,
    getDependencyViolations,
    getDependencyLinks,
    planCascade,
    setTaskCollapsed,
    toggleTask,
  }
}

function datesOf<TTask>(node: TaskNode<TTask>): Dates {
  return { start: node.start, end: node.end }
}

function changeOf<TTask>(
  task: EventModel<TTask>,
  dates: Dates,
  days: DayNumbers,
): CascadeChange<TTask> {
  return {
    eventId: task.id,
    event: task,
    original: task.original,
    previous: { start: task.start, end: task.end, allDay: task.allDay },
    proposed: { start: days.toDate(dates.start), end: days.toDate(dates.end), allDay: task.allDay },
  }
}
