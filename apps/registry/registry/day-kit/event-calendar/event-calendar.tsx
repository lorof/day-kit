import { DragDropProvider } from '@dnd-kit/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { CalendarHeader } from '@/registry/day-kit/event-calendar/calendar-header'
import { MonthView } from '@/registry/day-kit/event-calendar/month-view'
import { TimeGridView } from '@/registry/day-kit/event-calendar/time-grid-view'
import {
  useEventCalendar,
  type EventCalendarInstance,
  type EventCalendarOptions,
} from '@/registry/day-kit/event-calendar/use-event-calendar'
import { EventDragOverlay, useEventDnd } from '@/registry/day-kit/event-calendar/use-event-dnd'

export type {
  CalendarEvent,
  EventColor,
} from '@/registry/day-kit/event-calendar/use-event-calendar'

function Body(props: { readonly calendar: EventCalendarInstance }): ReactNode {
  const { calendar } = props
  const model = calendar.getViewModel()
  if (model.view === 'month') return <MonthView calendar={calendar} />
  const days = model.view === 'week' ? model.week.days : [model.day]
  return <TimeGridView calendar={calendar} days={days} />
}

/**
 * An event calendar: month, week and day views with drag and drop. Dates, time zones, DST,
 * calendar systems, layout and drag rules come from @day-kit/react; this folder is only markup,
 * so change any part of it.
 */
export function EventCalendar(
  props: EventCalendarOptions & { readonly className?: string },
): ReactNode {
  const calendar = useEventCalendar(props)
  const dnd = useEventDnd(calendar)
  return (
    // The calendar's own direction (Hebrew, Arabic, Persian locales are right-to-left), so the
    // header, grids and events mirror together, whatever the page direction is.
    <div
      dir={calendar.getLocalization().direction}
      className={cn('bg-background text-foreground flex flex-col', props.className)}
    >
      <CalendarHeader calendar={calendar} />
      <DragDropProvider {...dnd}>
        <Body calendar={calendar} />
        <EventDragOverlay />
      </DragDropProvider>
    </div>
  )
}
