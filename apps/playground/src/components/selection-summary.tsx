import type { ReactNode } from 'react'
import type { PlaygroundCalendar } from '../utils/calendar-setup'

function describe(calendar: PlaygroundCalendar): string {
  const selection = calendar.getSelection()
  const format = (date: Date) => calendar.formatDate(date, { dateStyle: 'medium' })
  if (selection === null) return 'Nothing selected'
  if (selection instanceof Date) return format(selection)
  if (Array.isArray(selection))
    return selection.length === 0 ? 'Nothing selected' : selection.map(format).join(', ')
  if (!('start' in selection)) return 'Nothing selected'
  const end = selection.end === null ? '…' : format(selection.end)
  return `${format(selection.start)} → ${end}`
}

export function SelectionSummary(props: { readonly calendar: PlaygroundCalendar }): ReactNode {
  const { calendar } = props
  const selectedEventId = calendar.getState().selectedEventId
  const selectedEvent = selectedEventId === null ? undefined : calendar.getEvent(selectedEventId)
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-zinc-600 dark:text-zinc-400">
      <span>
        <span className="font-medium text-zinc-900 dark:text-zinc-100">Selection: </span>
        {describe(calendar)}
      </span>
      {selectedEvent === undefined ? null : (
        <span>
          <span className="font-medium text-zinc-900 dark:text-zinc-100">Event: </span>
          {selectedEvent.original.title} <span className="text-xs">(Delete key removes it)</span>
        </span>
      )}
    </div>
  )
}
