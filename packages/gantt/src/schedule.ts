import type { DependencyType, DependencyViolation, GanttIssue, TaskDependency } from './gantt-types'

/** Day numbers carry fractions of a day; ignore rounding noise below a millisecond-ish. */
export const epsilon = 1e-6

export interface DependencyEdge {
  readonly from: string
  readonly to: string
  readonly type: DependencyType
  readonly lagDays: number
}

export interface Dates {
  readonly start: number
  readonly end: number
}

/**
 * How far `to` is past what one dependency requires: 0 when it is tight, negative when it is
 * violated (the successor would have to move that many days later).
 */
export function dependencyGap(edge: DependencyEdge, from: Dates, to: Dates): number {
  switch (edge.type) {
    case 'FS':
      return to.start - (from.end + edge.lagDays)
    case 'SS':
      return to.start - (from.start + edge.lagDays)
    case 'FF':
      return to.end - (from.end + edge.lagDays)
    case 'SF':
      return to.end - (from.start + edge.lagDays)
  }
}

export interface DependencyGraph {
  readonly edges: readonly DependencyEdge[]
  /** Every task in an order where predecessors come first (tasks in cycles are left out of edges). */
  readonly order: readonly string[]
  readonly issues: readonly GanttIssue[]
}

/** Validates dependencies and orders the tasks; edges that form cycles are reported and dropped. */
export function buildDependencyGraph(
  taskIds: readonly string[],
  dependenciesOf: (taskId: string) => readonly TaskDependency[],
): DependencyGraph {
  const known = new Set(taskIds)
  const issues: GanttIssue[] = []
  const candidates: DependencyEdge[] = []
  for (const to of taskIds) {
    for (const dependency of dependenciesOf(to)) {
      const from = dependency.taskId
      if (from === to) {
        issues.push({ code: 'self-dependency', taskId: to, relatedTaskId: from })
      } else if (!known.has(from)) {
        issues.push({ code: 'unknown-dependency', taskId: to, relatedTaskId: from })
      } else {
        candidates.push({
          from,
          to,
          type: dependency.type ?? 'FS',
          lagDays: dependency.lagDays ?? 0,
        })
      }
    }
  }

  // Kahn's algorithm: what remains after it is in (or behind) a cycle.
  const incoming = new Map(taskIds.map((id) => [id, 0]))
  const outgoing = new Map<string, DependencyEdge[]>()
  for (const edge of candidates) {
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1)
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge])
  }
  const queue = taskIds.filter((id) => incoming.get(id) === 0)
  const order: string[] = []
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index]
    if (id === undefined) continue
    order.push(id)
    for (const edge of outgoing.get(id) ?? []) {
      const remaining = (incoming.get(edge.to) ?? 0) - 1
      incoming.set(edge.to, remaining)
      if (remaining === 0) queue.push(edge.to)
    }
  }
  const ordered = new Set(order)
  const edges = candidates.filter((edge) => ordered.has(edge.from) && ordered.has(edge.to))
  for (const edge of candidates) {
    if (ordered.has(edge.to)) continue
    issues.push({ code: 'dependency-cycle', taskId: edge.to, relatedTaskId: edge.from })
  }
  // Tasks in cycles keep their dates; place them last so every task is scheduled once.
  for (const id of taskIds) if (!ordered.has(id)) order.push(id)
  return { edges, order, issues }
}

export function findViolations(
  graph: DependencyGraph,
  dates: ReadonlyMap<string, Dates>,
): DependencyViolation[] {
  const violations: DependencyViolation[] = []
  for (const edge of graph.edges) {
    const from = dates.get(edge.from)
    const to = dates.get(edge.to)
    if (from === undefined || to === undefined) continue
    const gap = dependencyGap(edge, from, to)
    if (gap < -epsilon) {
      violations.push({ fromTaskId: edge.from, toTaskId: edge.to, type: edge.type, days: -gap })
    }
  }
  return violations
}

export interface Slack {
  readonly slackDays: number
  readonly latestEnd: number
}

/**
 * Critical path method on the current dates: the latest end of each task that keeps every successor
 * and the project end in place, and the slack against its actual end.
 */
export function computeSlack(
  graph: DependencyGraph,
  dates: ReadonlyMap<string, Dates>,
): Map<string, Slack> {
  const projectEnd = Math.max(...[...dates.values()].map((task) => task.end))
  const outgoing = new Map<string, DependencyEdge[]>()
  for (const edge of graph.edges)
    outgoing.set(edge.from, [...(outgoing.get(edge.from) ?? []), edge])
  const latest = new Map<string, Dates>()
  const result = new Map<string, Slack>()
  for (const id of [...graph.order].reverse()) {
    const own = dates.get(id)
    if (own === undefined) continue
    const duration = own.end - own.start
    let latestEnd = projectEnd
    for (const edge of outgoing.get(id) ?? []) {
      const successor = latest.get(edge.to)
      if (successor === undefined) continue
      const bound = {
        FS: successor.start - edge.lagDays,
        SS: successor.start - edge.lagDays + duration,
        FF: successor.end - edge.lagDays,
        SF: successor.end - edge.lagDays + duration,
      }[edge.type]
      latestEnd = Math.min(latestEnd, bound)
    }
    latest.set(id, { start: latestEnd - duration, end: latestEnd })
    result.set(id, { slackDays: latestEnd - own.end, latestEnd })
  }
  return result
}

export interface CascadeTarget {
  readonly getDates: (taskId: string) => Dates | undefined
  /** Moves a task (and, for a parent task, its descendants) later, updating rolled-up parents. */
  readonly shift: (taskId: string, days: number) => void
  readonly isLocked: (taskId: string) => boolean
}

/**
 * Pushes successors later until every dependency holds, keeping durations. Only moves tasks later:
 * a dependency that already holds never pulls a task earlier. Moving a child can move its parent's
 * rolled-up dates, so it repeats passes until nothing moves (bounded for contradictory plans, such
 * as a task that depends on its own parent).
 */
export function cascade(graph: DependencyGraph, target: CascadeTarget): void {
  const incoming = new Map<string, DependencyEdge[]>()
  for (const edge of graph.edges) incoming.set(edge.to, [...(incoming.get(edge.to) ?? []), edge])
  for (let pass = 0; pass <= graph.order.length; pass++) {
    let moved = false
    for (const id of graph.order) {
      if (target.isLocked(id)) continue
      let shift = 0
      for (const edge of incoming.get(id) ?? []) {
        const from = target.getDates(edge.from)
        const own = target.getDates(id)
        if (from === undefined || own === undefined) continue
        shift = Math.max(shift, -dependencyGap(edge, from, own))
      }
      if (shift > epsilon) {
        target.shift(id, shift)
        moved = true
      }
    }
    if (!moved) return
  }
}
