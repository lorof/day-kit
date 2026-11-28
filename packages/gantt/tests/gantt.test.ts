import { createCalendar, eventsFeature, timelineFeature } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { describe, expect, it } from 'vitest'
import { dependencyPath, dependencyPoints, ganttFeature, type TaskDependency } from '../src/index'

interface Task {
  readonly id: string
  readonly start: Date
  readonly end: Date
  readonly allDay?: boolean
  readonly parent?: string
  readonly after?: readonly TaskDependency[]
}

const engine = createTemporalDateEngine()
const day = (n: number) => new Date(Date.UTC(2024, 2, n))
const task = (id: string, start: number, end: number, extra: Partial<Task> = {}): Task => ({
  id,
  start: day(start),
  end: day(end),
  allDay: true,
  ...extra,
})

const tasks = eventsFeature<Task>()
const gantt = ganttFeature(tasks)

function create(events: readonly Task[], timeZone = 'UTC') {
  return createCalendar({
    dateEngine: engine,
    features: [timelineFeature, tasks, gantt],
    timeZone,
    clock: { now: () => new Date('2024-03-01T12:00:00Z') },
    initialState: { date: day(1), view: 'timeline' },
    timelineLength: 60,
    events,
    getTaskParentId: (t) => t.parent,
    getTaskDependencies: (t) => t.after,
  })
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10)

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('expected a value')
  return value
}

describe('task tree', () => {
  const plan = [
    task('design', 1, 2, { parent: 'phase' }),
    task('phase', 1, 2),
    task('build', 5, 10, { parent: 'phase' }),
    task('spec', 3, 5, { parent: 'design' }),
    task('mock', 2, 4, { parent: 'design' }),
    task('launch', 12, 13),
  ]

  it('orders rows by the input array, nests them and rolls up parent dates', () => {
    const rows = create(plan).getGanttRows()
    expect(rows.map((row) => [row.id, row.depth, row.index])).toEqual([
      ['phase', 0, 0],
      ['design', 1, 1],
      ['spec', 2, 2],
      ['mock', 2, 3],
      ['build', 1, 4],
      ['launch', 0, 5],
    ])
    const byId = Object.fromEntries(rows.map((row) => [row.id, row]))
    expect([isoDay(must(byId['design']).start), isoDay(must(byId['design']).end)]).toEqual([
      '2024-03-02',
      '2024-03-05',
    ])
    expect([isoDay(must(byId['phase']).start), isoDay(must(byId['phase']).end)]).toEqual([
      '2024-03-02',
      '2024-03-10',
    ])
    expect(must(byId['phase']).hasChildren).toBe(true)
    expect(must(byId['launch']).hasChildren).toBe(false)
  })

  it('collapses and expands subtrees through a state slice', () => {
    const calendar = create(plan)
    const changes: (readonly string[])[] = []
    calendar.setOptions((options) => ({
      ...options,
      onCollapsedTaskIdsChange: (ids) => changes.push(ids),
    }))
    must(calendar.getGanttRows().find((row) => row.id === 'design')).toggle()
    expect(calendar.getState().collapsedTaskIds).toEqual(['design'])
    expect(calendar.getGanttRows().map((row) => row.id)).toEqual([
      'phase',
      'design',
      'build',
      'launch',
    ])
    calendar.toggleTask('phase')
    expect(calendar.getGanttRows().map((row) => row.id)).toEqual(['phase', 'launch'])
    calendar.setTaskCollapsed('phase', false)
    calendar.setTaskCollapsed('design', false)
    expect(calendar.getGanttRows()).toHaveLength(6)
    expect(changes).toEqual([['design'], ['design', 'phase'], ['design'], []])
  })

  it('reports unknown parents and parent cycles and keeps those tasks as roots', () => {
    const calendar = create([
      task('a', 1, 2, { parent: 'b' }),
      task('b', 1, 2, { parent: 'a' }),
      task('c', 1, 2, { parent: 'missing' }),
    ])
    expect(calendar.getGanttIssues()).toEqual(
      expect.arrayContaining([
        { code: 'parent-cycle', taskId: 'a', relatedTaskId: 'b' },
        { code: 'parent-cycle', taskId: 'b', relatedTaskId: 'a' },
        { code: 'unknown-parent', taskId: 'c', relatedTaskId: 'missing' },
      ]),
    )
    expect(calendar.getGanttRows().map((row) => row.depth)).toEqual([0, 0, 0])
  })
})

describe('dependencies', () => {
  it('validates references and cycles', () => {
    const calendar = create([
      task('a', 1, 2, { after: [{ taskId: 'a' }, { taskId: 'ghost' }] }),
      task('b', 3, 4, { after: [{ taskId: 'c' }] }),
      task('c', 5, 6, { after: [{ taskId: 'b' }] }),
    ])
    expect(calendar.getGanttIssues()).toEqual(
      expect.arrayContaining([
        { code: 'self-dependency', taskId: 'a', relatedTaskId: 'a' },
        { code: 'unknown-dependency', taskId: 'a', relatedTaskId: 'ghost' },
        { code: 'dependency-cycle', taskId: 'b', relatedTaskId: 'c' },
        { code: 'dependency-cycle', taskId: 'c', relatedTaskId: 'b' },
      ]),
    )
    expect(calendar.getDependencyLinks()).toEqual([])
  })

  it('finds violations for every dependency type, with lag', () => {
    const calendar = create([
      task('a', 5, 10),
      task('fs', 9, 12, { after: [{ taskId: 'a' }] }), // starts 1 day before a ends
      task('ss', 6, 8, { after: [{ taskId: 'a', type: 'SS', lagDays: 2 }] }), // needs 7
      task('ff', 1, 9, { after: [{ taskId: 'a', type: 'FF' }] }), // ends 1 day early
      task('sf', 1, 3, { after: [{ taskId: 'a', type: 'SF', lagDays: -1 }] }), // needs end 4
      task('ok', 12, 13, { after: [{ taskId: 'a', lagDays: 2 }] }),
    ])
    expect(calendar.getDependencyViolations()).toEqual([
      { fromTaskId: 'a', toTaskId: 'fs', type: 'FS', days: 1 },
      { fromTaskId: 'a', toTaskId: 'ss', type: 'SS', days: 1 },
      { fromTaskId: 'a', toTaskId: 'ff', type: 'FF', days: 1 },
      { fromTaskId: 'a', toTaskId: 'sf', type: 'SF', days: 1 },
    ])
  })
})

describe('critical path', () => {
  const plan = [
    task('a', 1, 3),
    task('b', 3, 8, { after: [{ taskId: 'a' }] }),
    task('c', 3, 5, { after: [{ taskId: 'a' }] }),
    task('d', 8, 10, { after: [{ taskId: 'b' }, { taskId: 'c' }] }),
  ]

  it('computes slack and marks the critical chain', () => {
    const calendar = create(plan)
    const schedule = (id: string) => must(calendar.getTaskSchedule(id))
    expect(['a', 'b', 'c', 'd'].map((id) => schedule(id).isCritical)).toEqual([
      true,
      true,
      false,
      true,
    ])
    expect(schedule('c').slackDays).toBe(3)
    expect(isoDay(schedule('c').latestEnd)).toBe('2024-03-08')
    const links = calendar.getDependencyLinks()
    expect(links.filter((link) => link.isCritical).map((link) => link.id)).toEqual(['a->b', 'b->d'])
  })

  it('keeps the slack in whole days across a DST change', () => {
    const calendar = create(
      [
        {
          id: 'a',
          start: new Date('2024-03-08T05:00:00Z'),
          end: new Date('2024-03-09T05:00:00Z'),
          allDay: true,
        },
        {
          id: 'b',
          start: new Date('2024-03-09T05:00:00Z'),
          end: new Date('2024-03-11T04:00:00Z'),
          allDay: true,
        },
        {
          id: 'c',
          start: new Date('2024-03-12T04:00:00Z'),
          end: new Date('2024-03-13T04:00:00Z'),
          allDay: true,
          after: [{ taskId: 'a' }],
        },
      ],
      'America/New_York',
    )
    expect(calendar.getTaskSchedule('b')?.slackDays).toBe(2)
    expect(calendar.getTaskSchedule('a')?.slackDays).toBe(3)
  })
})

describe('cascade', () => {
  it('pushes successors later through the chain, keeping durations', () => {
    const calendar = create([
      task('a', 1, 3),
      task('b', 3, 5, { after: [{ taskId: 'a' }] }),
      task('c', 8, 9, { after: [{ taskId: 'b' }] }), // has 3 days of room
      task('d', 1, 2),
    ])
    const changes = calendar.planCascade({
      eventId: 'a',
      proposed: { start: day(3), end: day(7), allDay: true },
    })
    expect(
      changes.map((c) => [c.eventId, isoDay(c.proposed.start), isoDay(c.proposed.end)]),
    ).toEqual([
      ['b', '2024-03-07', '2024-03-09'],
      ['c', '2024-03-09', '2024-03-10'],
    ])
    expect(changes[0]?.previous.start).toEqual(day(3))
  })

  it('never pulls tasks earlier', () => {
    const calendar = create([task('a', 5, 6), task('b', 10, 12, { after: [{ taskId: 'a' }] })])
    expect(
      calendar.planCascade({
        eventId: 'a',
        proposed: { start: day(1), end: day(2), allDay: true },
      }),
    ).toEqual([])
  })

  it('moves the subtree of a moved parent and pushes successors of rolled-up parents', () => {
    const calendar = create([
      task('phase', 1, 5),
      task('x', 1, 3, { parent: 'phase' }),
      task('y', 3, 5, { parent: 'phase' }),
      task('next', 5, 6, { after: [{ taskId: 'phase' }] }),
      task('z', 2, 4, { parent: 'other' }),
      task('other', 2, 4),
    ])
    const moved = calendar.planCascade({
      eventId: 'phase',
      proposed: { start: day(3), end: day(7), allDay: true },
    })
    const summary = Object.fromEntries(
      moved.map((c) => [c.eventId, `${isoDay(c.proposed.start)}/${isoDay(c.proposed.end)}`]),
    )
    expect(summary).toEqual({
      x: '2024-03-03/2024-03-05',
      y: '2024-03-05/2024-03-07',
      next: '2024-03-07/2024-03-08',
    })

    // Lengthening a child moves its parent's rolled-up end, which pushes the parent's successor.
    const grown = calendar.planCascade({
      eventId: 'y',
      proposed: { start: day(3), end: day(8), allDay: true },
    })
    expect(grown.map((c) => [c.eventId, isoDay(c.proposed.start), isoDay(c.proposed.end)])).toEqual(
      [
        ['phase', '2024-03-01', '2024-03-08'],
        ['next', '2024-03-08', '2024-03-09'],
      ],
    )
  })

  it('stops on a task that depends on its own parent', () => {
    const calendar = create([
      task('p', 1, 5),
      task('child', 1, 5, { parent: 'p', after: [{ taskId: 'p' }] }),
      task('first', 1, 2),
      task('other', 2, 3, { parent: 'p', after: [{ taskId: 'first' }] }),
    ])
    expect(() =>
      calendar.planCascade({
        eventId: 'first',
        proposed: { start: day(3), end: day(4), allDay: true },
      }),
    ).not.toThrow()
  })
})

describe('dependency links and paths', () => {
  const calendar = create([
    task('a', 2, 4),
    task('b', 4, 6, { after: [{ taskId: 'a' }] }),
    task('c', 2, 3, { after: [{ taskId: 'b', type: 'SS' }] }),
  ])
  const links = calendar.getDependencyLinks()
  const options = { unitWidth: 10, rowHeight: 20 }

  it('anchors links to bar edges on the timeline', () => {
    expect(links[0]).toMatchObject({
      id: 'a->b',
      fromRow: 0,
      toRow: 1,
      fromPosition: 3,
      toPosition: 3,
      fromSide: 'end',
      toSide: 'start',
      isViolated: false,
    })
    expect(links[1]).toMatchObject({ fromSide: 'start', toSide: 'start', isViolated: true })
  })

  it('routes arrows around the rows when there is no room, and SS arrows with one vertical', () => {
    const [ab, bc] = links
    // FS a -> b, touching: no room for the gap, so it turns back between the rows.
    expect(dependencyPoints(must(ab), options)).toEqual([
      { x: 30, y: 10 },
      { x: 38, y: 10 },
      { x: 38, y: 20 },
      { x: 22, y: 20 },
      { x: 22, y: 30 },
      { x: 30, y: 30 },
    ])
    // SS b -> c with c earlier: leave b's start leftwards to the further left of the two.
    expect(dependencyPoints(must(bc), options)).toEqual([
      { x: 30, y: 30 },
      { x: 2, y: 30 },
      { x: 2, y: 50 },
      { x: 10, y: 50 },
    ])
    expect(dependencyPath(must(ab), options)).toMatch(/^M 30 10 L 34 10 Q 38 10 38 14 /)
  })

  it('mirrors for right-to-left layouts', () => {
    const points = dependencyPoints(must(links[0]), { ...options, mirror: 600 })
    expect(points[0]).toEqual({ x: 570, y: 10 })
  })
})
