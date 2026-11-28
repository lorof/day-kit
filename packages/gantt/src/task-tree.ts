import type { EventModel } from '@day-kit/core'
import type { GanttIssue } from './gantt-types'

export interface TaskNode<TTask> {
  readonly task: EventModel<TTask>
  readonly parentId: string | null
  readonly children: TaskNode<TTask>[]
  /** Own dates, or rolled up from the descendants (in civil-day numbers). */
  start: number
  end: number
}

export interface TaskTree<TTask> {
  readonly roots: readonly TaskNode<TTask>[]
  readonly byId: ReadonlyMap<string, TaskNode<TTask>>
  readonly issues: readonly GanttIssue[]
}

/**
 * Builds the task tree in the order of the consumer's array. Unknown parents and parent cycles are
 * reported and their tasks become roots, so every task stays visible.
 */
export function buildTaskTree<TTask>(
  tasks: readonly EventModel<TTask>[],
  parentOf: (task: TTask) => string | null | undefined,
  toDays: (date: Date) => number,
): TaskTree<TTask> {
  const issues: GanttIssue[] = []
  const byId = new Map<string, TaskNode<TTask>>()
  for (const task of tasks) {
    byId.set(task.id, {
      task,
      parentId: parentOf(task.original) ?? null,
      children: [],
      start: toDays(task.start),
      end: toDays(task.end),
    })
  }

  const parentIdOf = (node: TaskNode<TTask>): string | null => {
    if (node.parentId === null) return null
    if (!byId.has(node.parentId)) return null
    return node.parentId
  }
  const inCycle = (node: TaskNode<TTask>): boolean => {
    const seen = new Set<string>([node.task.id])
    for (let parent = parentIdOf(node); parent !== null;) {
      if (seen.has(parent)) return true
      seen.add(parent)
      const next = byId.get(parent)
      parent = next === undefined ? null : parentIdOf(next)
    }
    return false
  }

  const roots: TaskNode<TTask>[] = []
  for (const node of byId.values()) {
    const id = node.task.id
    if (node.parentId !== null && !byId.has(node.parentId)) {
      issues.push({ code: 'unknown-parent', taskId: id, relatedTaskId: node.parentId })
      roots.push(node)
    } else if (node.parentId !== null && inCycle(node)) {
      issues.push({ code: 'parent-cycle', taskId: id, relatedTaskId: node.parentId })
      roots.push(node)
    } else if (node.parentId === null) {
      roots.push(node)
    } else {
      byId.get(node.parentId)?.children.push(node)
    }
  }

  const rollUp = (node: TaskNode<TTask>): void => {
    if (node.children.length === 0) return
    for (const child of node.children) rollUp(child)
    node.start = Math.min(...node.children.map((child) => child.start))
    node.end = Math.max(...node.children.map((child) => child.end))
  }
  for (const root of roots) rollUp(root)

  return { roots, byId, issues }
}

/** The node and every descendant. */
export function descendantsOf<TTask>(node: TaskNode<TTask>): TaskNode<TTask>[] {
  return [node, ...node.children.flatMap((child) => descendantsOf(child))]
}
