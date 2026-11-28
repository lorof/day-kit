import type { Appointment } from './virtual-agenda'

const titles = [
  'Standup',
  'Design review',
  'Lunch',
  '1:1',
  'Planning',
  'Retro',
  'Interview',
  'Demo',
]

/** Deterministic pseudo-random events: `count` meetings over the year starting at `from`. */
export function generateEvents(count: number, from: Date): Appointment[] {
  let seed = 42
  const random = () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648
    return seed / 2_147_483_648
  }
  const start = new Date(from)
  start.setHours(0, 0, 0, 0)
  return Array.from({ length: count }, (_, index) => {
    const day = Math.floor(random() * 365)
    const minutes = 8 * 60 + Math.floor(random() * 20) * 30 // 08:00–17:30
    const begins = new Date(start)
    begins.setDate(begins.getDate() + day)
    begins.setMinutes(minutes)
    const ends = new Date(begins.getTime() + (1 + Math.floor(random() * 4)) * 30 * 60_000)
    return {
      id: `event-${String(index)}`,
      title: titles[Math.floor(random() * titles.length)] ?? 'Meeting',
      start: begins,
      end: ends,
    }
  })
}
