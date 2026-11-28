import type { DependencyLink } from './gantt-types'

export interface DependencyPathOptions {
  /** Pixels per timeline unit (a day, or an hour on the hour scale). */
  readonly unitWidth: number
  /** Pixels per row. Arrows connect the vertical middles of the rows. */
  readonly rowHeight: number
  /** Horizontal distance an arrow leaves and enters a bar with. Default: 8. */
  readonly gap?: number | undefined
  /** Corner radius. Default: 4. */
  readonly radius?: number | undefined
  /**
   * The total width for right-to-left layouts: x becomes `mirror - x`, so arrows follow bars placed
   * with `inset-inline-start`. Default: none (left-to-right).
   */
  readonly mirror?: number | undefined
}

export interface Point {
  readonly x: number
  readonly y: number
}

/**
 * The corner points of an orthogonal arrow between two bars, in pixels. It leaves the predecessor's
 * edge (end: rightwards, start: leftwards), enters the successor's edge from the matching side, and
 * detours between the rows when the successor lies behind. Pure: no DOM, usable with SVG or canvas.
 */
export function dependencyPoints(link: DependencyLink, options: DependencyPathOptions): Point[] {
  const gap = options.gap ?? 8
  const half = options.rowHeight / 2
  const from = {
    x: link.fromPosition * options.unitWidth,
    y: link.fromRow * options.rowHeight + half,
  }
  const to = { x: link.toPosition * options.unitWidth, y: link.toRow * options.rowHeight + half }
  const out = link.fromSide === 'end' ? 1 : -1
  const into = link.toSide === 'start' ? 1 : -1
  const exitX = from.x + out * gap
  const approachX = to.x - into * gap
  // Between the two rows, where a detour runs without crossing either bar.
  const betweenY =
    link.toRow >= link.fromRow
      ? (link.fromRow + 1) * options.rowHeight
      : link.fromRow * options.rowHeight

  let points: Point[]
  if (out !== into) {
    // SS (exit left, enter from the left) or FF (exit right, enter from the right): one vertical.
    const x = out === -1 ? Math.min(exitX, approachX) : Math.max(exitX, approachX)
    points = [from, { x, y: from.y }, { x, y: to.y }, to]
  } else if ((out === 1 && approachX >= exitX) || (out === -1 && approachX <= exitX)) {
    points = [from, { x: exitX, y: from.y }, { x: exitX, y: to.y }, to]
  } else {
    // The successor is behind: go around between the rows.
    points = [
      from,
      { x: exitX, y: from.y },
      { x: exitX, y: betweenY },
      { x: approachX, y: betweenY },
      { x: approachX, y: to.y },
      to,
    ]
  }
  const mirror = options.mirror
  return mirror === undefined
    ? points
    : points.map((point) => ({ x: mirror - point.x, y: point.y }))
}

/** An SVG path (`d`) for a dependency arrow with rounded corners. Pair it with a `marker-end`. */
export function dependencyPath(link: DependencyLink, options: DependencyPathOptions): string {
  const points = dependencyPoints(link, options).filter(
    (point, index, all) =>
      index === 0 || point.x !== all[index - 1]?.x || point.y !== all[index - 1]?.y,
  )
  const radius = options.radius ?? 4
  const first = points[0]
  if (first === undefined) return ''
  const commands = [`M ${round(first.x)} ${round(first.y)}`]
  for (let index = 1; index < points.length; index++) {
    const point = points[index]
    const previous = points[index - 1]
    const next = points[index + 1]
    if (point === undefined || previous === undefined) continue
    if (next === undefined || radius === 0) {
      commands.push(`L ${round(point.x)} ${round(point.y)}`)
      continue
    }
    // Shorten both segments around the corner and curve through it.
    const r = Math.min(radius, distance(previous, point) / 2, distance(point, next) / 2)
    const before = towards(point, previous, r)
    const after = towards(point, next, r)
    commands.push(`L ${round(before.x)} ${round(before.y)}`)
    commands.push(`Q ${round(point.x)} ${round(point.y)} ${round(after.x)} ${round(after.y)}`)
  }
  return commands.join(' ')
}

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function towards(from: Point, to: Point, length: number): Point {
  const total = distance(from, to)
  if (total === 0) return from
  return {
    x: from.x + ((to.x - from.x) / total) * length,
    y: from.y + ((to.y - from.y) / total) * length,
  }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
