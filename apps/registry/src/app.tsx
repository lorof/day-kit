import type { CalendarSystem } from '@day-kit/core'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EventCalendar, type CalendarEvent } from '@/registry/day-kit/event-calendar/event-calendar'
import { sampleEvents } from './sample-events'

const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
const zones = [
  browserZone,
  'America/New_York',
  'Europe/London',
  'Asia/Jerusalem',
  'Asia/Tokyo',
].filter((zone, index, all) => all.indexOf(zone) === index)

// Every calendar system day-kit supports, each with a locale that writes it natively.
const calendars: readonly { id: string; label: string; system: CalendarSystem; locale: string }[] =
  [
    { id: 'gregory', label: 'Gregorian · English', system: 'gregory', locale: 'en-US' },
    { id: 'iso8601', label: 'ISO 8601 · English (UK)', system: 'iso8601', locale: 'en-GB' },
    { id: 'buddhist', label: 'Buddhist · ไทย', system: 'buddhist', locale: 'th-TH' },
    { id: 'chinese', label: 'Chinese · 中文', system: 'chinese', locale: 'zh-CN' },
    { id: 'coptic', label: 'Coptic · العربية (مصر)', system: 'coptic', locale: 'ar-EG' },
    { id: 'dangi', label: 'Dangi · 한국어', system: 'dangi', locale: 'ko-KR' },
    { id: 'ethiopic', label: 'Ethiopic · አማርኛ', system: 'ethiopic', locale: 'am-ET' },
    { id: 'ethioaa', label: 'Ethiopic (Amete Alem) · አማርኛ', system: 'ethioaa', locale: 'am-ET' },
    { id: 'hebrew', label: 'Hebrew · עברית', system: 'hebrew', locale: 'he-IL' },
    { id: 'indian', label: 'Indian national · हिन्दी', system: 'indian', locale: 'hi-IN' },
    {
      id: 'islamic-civil',
      label: 'Islamic (civil) · العربية',
      system: 'islamic-civil',
      locale: 'ar-SA',
    },
    {
      id: 'islamic-tbla',
      label: 'Islamic (tabular) · العربية',
      system: 'islamic-tbla',
      locale: 'ar-SA',
    },
    {
      id: 'islamic-umalqura',
      label: 'Islamic (Umm al-Qura) · العربية',
      system: 'islamic-umalqura',
      locale: 'ar-SA',
    },
    { id: 'japanese', label: 'Japanese · 日本語', system: 'japanese', locale: 'ja-JP' },
    { id: 'persian', label: 'Persian · فارسی', system: 'persian', locale: 'fa-IR' },
    { id: 'roc', label: 'Minguo (ROC) · 中文 (台灣)', system: 'roc', locale: 'zh-TW' },
  ]

// The week clocks go back in New York: Sunday Nov 7, 2027 has 25 hours and 1:00 twice.
const dstWeek = { zone: 'America/New_York', date: new Date('2027-11-07T12:00:00Z') }
// A GitHub registry: the CLI reads the component from this repository (root registry.json).
const installCommand = 'npx shadcn@latest add lorof/day-kit/event-calendar'

function Field(props: { readonly label: string; readonly children: ReactNode }): ReactNode {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium">
      <span className="text-muted-foreground">{props.label}</span>
      {props.children}
    </label>
  )
}

/** Whole days, negative allowed. */
function AdjustmentInput(props: {
  readonly value: number
  readonly onChange: (value: number) => void
}): ReactNode {
  return (
    <input
      type="number"
      step={1}
      className="border-input bg-background h-9 w-24 rounded-md border px-3 text-sm"
      value={props.value}
      onChange={(event) => {
        const value = Number(event.target.value)
        if (Number.isInteger(value)) props.onChange(value)
      }}
    />
  )
}

export function App(): ReactNode {
  const [events, setEvents] = useState(() => sampleEvents(new Date()))
  const [zone, setZone] = useState(browserZone)
  const [calendarId, setCalendarId] = useState('gregory')
  const [secondaryId, setSecondaryId] = useState('none')
  // Whole days to shift each calendar by, e.g. -1 when a Hijri month began a day later (moon sighting).
  const [dayAdjustment, setDayAdjustment] = useState(0)
  const [secondaryDayAdjustment, setSecondaryDayAdjustment] = useState(0)
  const [start, setStart] = useState<{ date: Date; key: number } | undefined>(undefined)
  const [last, setLast] = useState('Drag an event, resize it, or drag on an empty slot.')
  const setup = calendars.find((item) => item.id === calendarId) ?? calendars[0]
  // The second calendar keeps its own native locale ("6日", "٥"), whatever the primary one is.
  const secondary = calendars.find((item) => item.id === secondaryId && item.id !== calendarId)

  const update = (id: string, change: Partial<CalendarEvent>) => {
    setEvents((current) =>
      current.map((event) => (event.id === id ? { ...event, ...change } : event)),
    )
  }

  return (
    <div className="bg-background text-foreground min-h-screen">
      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
        <header className="flex flex-col gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Event calendar for shadcn/ui</h1>
          <p className="text-muted-foreground max-w-2xl">
            Month, week and day views with drag and drop. The calendar logic (dates, time zones,
            DST, 16 calendar systems, layout, drag rules) lives in the versioned{' '}
            <a className="underline" href="https://github.com/lorof/day-kit">
              day-kit
            </a>{' '}
            package; the component you install is only markup, so you own every pixel.
          </p>
          <code className="bg-muted w-fit rounded-md px-3 py-2 text-sm">{installCommand}</code>
        </header>

        <section className="flex flex-wrap items-end gap-4">
          <Field label="Time zone">
            <Select value={zone} onValueChange={setZone}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {zones.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Calendar">
            <Select value={calendarId} onValueChange={setCalendarId}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {calendars.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Second calendar">
            <Select value={secondaryId} onValueChange={setSecondaryId}>
              <SelectTrigger className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {calendars
                  .filter((item) => item.id !== calendarId)
                  .map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Day adjustment">
            <AdjustmentInput value={dayAdjustment} onChange={setDayAdjustment} />
          </Field>
          {secondary === undefined ? null : (
            <Field label="Second calendar adjustment">
              <AdjustmentInput
                value={secondaryDayAdjustment}
                onChange={setSecondaryDayAdjustment}
              />
            </Field>
          )}
          <Button
            variant="outline"
            onClick={() => {
              setZone(dstWeek.zone)
              setStart({ date: dstWeek.date, key: Date.now() })
            }}
          >
            Show a DST week (25-hour day)
          </Button>
        </section>

        <EventCalendar
          key={start?.key}
          className="rounded-xl border p-4"
          events={events}
          timeZone={zone}
          calendarSystem={
            setup === undefined ? undefined : { calendarSystem: setup.system, dayAdjustment }
          }
          locale={setup?.locale}
          secondaryCalendars={
            secondary === undefined
              ? undefined
              : [
                  {
                    calendarSystem: secondary.system,
                    locale: secondary.locale,
                    dayAdjustment: secondaryDayAdjustment,
                  },
                ]
          }
          defaultDate={start?.date}
          validateEventChange={(change) =>
            change.proposed.end.getTime() - change.proposed.start.getTime() <= 4 * 3_600_000 ||
            'At most 4 hours'
          }
          onEventChange={(change) => {
            update(change.eventId, {
              start: change.proposed.start,
              end: change.proposed.end,
              allDay: change.proposed.allDay,
            })
            setLast(`${change.kind === 'move' ? 'Moved' : 'Resized'} “${change.original.title}”`)
          }}
          onEventCreate={(draft) => {
            setEvents((current) => [
              ...current,
              { id: crypto.randomUUID(), title: 'New event', color: 'rose', ...draft },
            ])
            setLast('Created an event')
          }}
          onEventClick={(event) => {
            setLast(`Clicked “${event.title}”`)
          }}
        />
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {last}
        </p>
      </main>
    </div>
  )
}
