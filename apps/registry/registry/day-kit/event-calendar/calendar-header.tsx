import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
// Only the class generator: it is the same in every shadcn base (Radix, Base UI, React Aria).
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type {
  EventCalendarInstance,
  EventCalendarView,
} from '@/registry/day-kit/event-calendar/use-event-calendar'

const views: readonly EventCalendarView[] = ['month', 'week', 'day']

function title(calendar: EventCalendarInstance): string {
  const model = calendar.getViewModel()
  if (model.view === 'week') return model.week.label
  if (model.view === 'day') return model.day.fullLabel
  return calendar.getMonthModel().label
}

export function CalendarHeader(props: { readonly calendar: EventCalendarInstance }): ReactNode {
  const { calendar } = props
  return (
    <div className="flex flex-wrap items-center gap-2 pb-3">
      <button
        type="button"
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
        onClick={calendar.today}
      >
        Today
      </button>
      {/* Chevrons point the way time flows: mirrored in right-to-left calendars. */}
      <button
        type="button"
        aria-label="Previous"
        className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        onClick={calendar.previous}
      >
        <ChevronLeft className="rtl:rotate-180" />
      </button>
      <button
        type="button"
        aria-label="Next"
        className={buttonVariants({ variant: 'ghost', size: 'icon' })}
        onClick={calendar.next}
      >
        <ChevronRight className="rtl:rotate-180" />
      </button>
      <h2 className="flex-1 text-lg font-semibold">{title(calendar)}</h2>
      <div className="flex gap-1" role="group" aria-label="View">
        {views.map((view) => (
          <button
            key={view}
            type="button"
            aria-pressed={calendar.getView() === view}
            className={cn(
              buttonVariants({
                variant: calendar.getView() === view ? 'secondary' : 'ghost',
                size: 'sm',
              }),
              'capitalize',
            )}
            onClick={() => {
              calendar.setView(view)
            }}
          >
            {view}
          </button>
        ))}
      </div>
    </div>
  )
}
