import type { EventColor, PlaygroundEvent } from './playground-event'

export type EventDensity = 'low' | 'normal' | 'high'

export interface SampleEventOptions {
  readonly timed: boolean
  readonly allDay: boolean
  readonly multiDay: boolean
  readonly overlapping: boolean
  readonly density: EventDensity
}

const colors: readonly EventColor[] = ['sky', 'emerald', 'amber', 'rose', 'violet']
const titles = [
  'Standup',
  'Design review',
  'Lunch',
  '1:1',
  'Planning',
  'Workshop',
  'Dentist',
  'Gym',
  'Interview',
  'Retro',
]
const densityPerWeek: Readonly<Record<EventDensity, number>> = { low: 4, normal: 10, high: 24 }

/** Deterministic PRNG (mulberry32): the same seed always produces the same events. */
function random(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}

/** Local wall-clock Date in the browser's zone (sample data only; no calendar logic). */
function local(base: Date, dayOffset: number, hour = 0, minute = 0): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hour, minute)
}

/**
 * Realistic, deterministic sample events around `base` (± 6 weeks): appointments, all-day events,
 * overnight and multi-day events, overlaps, and events crossing month and year boundaries.
 */
export function generateSampleEvents(
  base: Date,
  options: SampleEventOptions,
  seed = 20261128,
): PlaygroundEvent[] {
  const next = random(seed)
  const pick = <T>(list: readonly T[]): T =>
    list[Math.floor(next() * list.length)] ?? (list[0] as T)
  const events: PlaygroundEvent[] = []
  const add = (event: Omit<PlaygroundEvent, 'id'>) => {
    events.push({ id: `event-${events.length + 1}`, ...event })
  }

  if (options.timed) {
    const count = densityPerWeek[options.density] * 12
    for (let index = 0; index < count; index++) {
      const dayOffset = Math.floor(next() * 84) - 42
      const hour = 8 + Math.floor(next() * 10)
      const startsAt = local(base, dayOffset, hour, pick([0, 0, 15, 30, 45]))
      const minutes = pick([30, 45, 60, 60, 90, 120])
      add({
        title: pick(titles),
        startsAt,
        endsAt: new Date(startsAt.getTime() + minutes * 60_000),
        allDay: false,
        color: pick(colors),
      })
    }
    add({
      title: 'Night flight',
      startsAt: local(base, 2, 22, 30),
      endsAt: local(base, 3, 6, 15),
      allDay: false,
      color: 'violet',
    })
    // Fixed instants around the 2026-03-08 New York spring-forward (DST preset).
    add({
      title: 'Across the DST gap',
      startsAt: new Date('2026-03-08T06:00:00Z'),
      endsAt: new Date('2026-03-08T08:00:00Z'),
      allDay: false,
      color: 'amber',
    })
    add({
      title: 'After the switch',
      startsAt: new Date('2026-03-08T13:00:00Z'),
      endsAt: new Date('2026-03-08T14:30:00Z'),
      allDay: false,
      color: 'sky',
    })
  }

  if (options.overlapping) {
    for (const [hour, minutes] of [
      [10, 120],
      [10, 60],
      [10, 30],
      [11, 90],
      [11, 30],
    ] as const) {
      add({
        title: 'Overlap',
        startsAt: local(base, 1, hour),
        endsAt: local(base, 1, hour, minutes),
        allDay: false,
        color: 'rose',
      })
    }
  }

  if (options.allDay) {
    for (let index = 0; index < densityPerWeek[options.density] * 2; index++) {
      const dayOffset = Math.floor(next() * 84) - 42
      add({
        title: pick(['Holiday', 'Deadline', 'Birthday', 'Release']),
        startsAt: local(base, dayOffset),
        endsAt: local(base, dayOffset + 1),
        allDay: true,
        color: pick(colors),
      })
    }
  }

  if (options.multiDay) {
    add({
      title: 'Conference',
      startsAt: local(base, 3),
      endsAt: local(base, 6),
      allDay: true,
      color: 'emerald',
    })
    add({
      title: 'Vacation',
      startsAt: local(base, 9),
      endsAt: local(base, 16),
      allDay: true,
      color: 'amber',
    })
    const monthEnd = new Date(base.getFullYear(), base.getMonth() + 1, 0)
    add({
      title: 'Month-end close',
      startsAt: local(monthEnd, -1),
      endsAt: local(monthEnd, 2),
      allDay: true,
      color: 'sky',
    })
    const yearEnd = new Date(base.getFullYear(), 11, 30)
    add({
      title: 'New Year trip',
      startsAt: local(yearEnd, 0),
      endsAt: local(yearEnd, 4),
      allDay: true,
      color: 'violet',
    })
  }

  return events
}
