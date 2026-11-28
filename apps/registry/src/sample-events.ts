import type { CalendarEvent, EventColor } from '@/registry/day-kit/event-calendar/event-calendar'

const titles: readonly [string, EventColor][] = [
  ['Standup', 'blue'],
  ['Design review', 'violet'],
  ['Lunch', 'amber'],
  ['1:1', 'green'],
  ['Planning', 'blue'],
  ['Focus time', 'rose'],
]

/** A few weeks of events around `anchor`, at fixed instants (so changing the zone moves them). */
export function sampleEvents(anchor: Date): CalendarEvent[] {
  const day = new Date(anchor)
  day.setHours(0, 0, 0, 0)
  day.setDate(day.getDate() - day.getDay() - 7)
  const events: CalendarEvent[] = []
  for (let offset = 0; offset < 28; offset++) {
    const date = new Date(day)
    date.setDate(day.getDate() + offset)
    if (date.getDay() === 0 || date.getDay() === 6) continue
    const count = 1 + (offset % 3)
    for (let index = 0; index < count; index++) {
      const [title, color] = titles[(offset + index * 2) % titles.length] ?? ['Meeting', 'blue']
      const start = new Date(date)
      start.setHours(9 + index * 2 + (offset % 2), offset % 2 === 0 ? 0 : 30)
      events.push({
        id: `e${String(offset)}-${String(index)}`,
        title,
        color,
        start,
        end: new Date(start.getTime() + (60 + (index % 2) * 30) * 60_000),
      })
    }
  }
  const offsite = new Date(day)
  offsite.setDate(day.getDate() + 10)
  events.push({
    id: 'offsite',
    title: 'Team offsite',
    color: 'green',
    allDay: true,
    start: offsite,
    end: new Date(offsite.getTime() + 2 * 86_400_000),
  })
  return events
}
