import type {
  CalendarStateOf,
  CalendarParams,
  DisabledDateContext,
  EventModel,
  SelectionMode,
  Weekday,
} from '@day-kit/core'
import { useCalendar } from '@day-kit/react'
import { DragDropProvider } from '@dnd-kit/react'
import { useEffect, useState, type ReactNode } from 'react'
import { CalendarView } from './calendar-views/calendar-view'
import { DragOverlayChip } from './components/drag-overlay-chip'
import { SelectionSummary } from './components/selection-summary'
import { Toolbar } from './components/toolbar'
import { SettingsPanel } from './controls/settings-panel'
import { DevtoolsPanel } from './devtools/devtools-panel'
import { useCalendarDnd } from './hooks/use-calendar-dnd'
import { useCallbackLog } from './hooks/use-callback-log'
import { useTheme } from './hooks/use-theme'
import type { Preset } from './presets/presets'
import { dateEngine, playgroundFeatures } from './utils/calendar-setup'
import {
  eventGenerationKeys,
  initialConfig,
  type PlaygroundConfig,
} from './utils/playground-config'
import {
  getEventAllDay,
  getEventEnd,
  getEventId,
  getEventStart,
  type PlaygroundEvent,
} from './utils/playground-event'
import { generateSampleEvents } from './utils/sample-events'

type PlaygroundState = CalendarStateOf<typeof playgroundFeatures, CalendarParams<SelectionMode>>

const weekdays: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6]
const workweekDays: readonly Weekday[] = [1, 2, 3, 4, 5]
const fridaySaturday: readonly Weekday[] = [5, 6]
const noEvents: readonly PlaygroundEvent[] = []
const calendarSystems = dateEngine.getSupportedCalendarSystems()
const sampleBase = new Date()

function toWeekday(value: PlaygroundConfig['weekStartsOn']): Weekday | undefined {
  return value === 'locale' ? undefined : weekdays[Number(value)]
}

/** Stable predicate (module scope): disables weekend days of the configured locale. */
function isWeekendDisabled(_date: Date, context: DisabledDateContext): boolean {
  return context.isWeekend
}

function byTitle(a: EventModel<PlaygroundEvent>, b: EventModel<PlaygroundEvent>): number {
  return a.original.title.localeCompare(b.original.title)
}

function localDate(value: string): Date | undefined {
  return value === '' ? undefined : new Date(`${value}T00:00`)
}

function positive(value: number): number | undefined {
  return value > 0 ? value : undefined
}

function sampleEvents(config: PlaygroundConfig): PlaygroundEvent[] {
  return generateSampleEvents(sampleBase, {
    timed: config.timedEvents,
    allDay: config.allDayEvents,
    multiDay: config.multiDayEvents,
    overlapping: config.overlappingEvents,
    density: config.density,
  })
}

export function App(): ReactNode {
  const [config, setConfig] = useState(initialConfig)
  const [events, setEvents] = useState(() => sampleEvents(initialConfig))
  const [controlledState, setControlledState] = useState<Partial<PlaygroundState> | undefined>(
    undefined,
  )
  const [settingsOpen, setSettingsOpen] = useState(true)
  const [devtoolsOpen, setDevtoolsOpen] = useState(true)
  const [theme, toggleTheme] = useTheme()
  const { entries, log, clear } = useCallbackLog()

  const calendar = useCalendar({
    dateEngine,
    features: playgroundFeatures,
    // The same shape for both: an id, or { calendarSystem, dayAdjustment }.
    calendarSystem: { calendarSystem: config.calendarSystem, dayAdjustment: config.dayAdjustment },
    secondaryCalendars:
      config.secondaryCalendar === 'none' || config.secondaryCalendar === config.calendarSystem
        ? undefined
        : [
            {
              calendarSystem: config.secondaryCalendar,
              locale: config.secondaryLocale === 'same' ? config.locale : config.secondaryLocale,
              dayAdjustment: config.secondaryDayAdjustment,
            },
          ],
    locale: config.locale,
    timeZone: config.timeZone,
    weekStartsOn: toWeekday(config.weekStartsOn),
    weekendDays: config.weekendFriday ? fridaySaturday : undefined,
    visibleWeekdays: config.workweek ? workweekDays : undefined,
    weekNumbering: config.weekNumbering,
    fixedWeeks: config.fixedWeeks,
    showOutsideDays: config.showOutsideDays,
    numberOfMonths: config.numberOfMonths,
    monthStep: config.monthStep,
    yearCount: config.yearCount,
    yearStep: config.yearStep,
    selectionMode: config.selectionMode,
    selectionGranularity: config.selectionGranularity,
    selectionRequired: config.selectionRequired,
    isDateDisabled: config.disableWeekends ? isWeekendDisabled : undefined,
    minDate: localDate(config.minDate),
    maxDate: localDate(config.maxDate),
    minRangeLength: positive(config.minRangeLength),
    maxRangeLength: positive(config.maxRangeLength),
    maxSelections: positive(config.maxSelections),
    events: config.eventsEnabled ? events : noEvents,
    getEventId,
    getEventStart,
    getEventEnd,
    getEventAllDay,
    maxEventLanes: positive(config.maxEventLanes),
    eventOrder: config.eventSorting === 'title' ? byTitle : undefined,
    slotDurationMinutes: config.slotDurationMinutes,
    snapDurationMinutes: config.snapDurationMinutes,
    startTime: config.startTime,
    endTime: config.endTime,
    state: config.controlled ? controlledState : undefined,
    onStateChange: (state, change) => {
      if (config.controlled) setControlledState(state)
      // Pointer-driven previews change state on every move; keep the log readable.
      if (change.reason !== 'interaction-preview' && change.reason !== 'range-preview') {
        log('onStateChange', { reason: change.reason, changed: change.changed })
      }
    },
    onDateChange: (date, change) => {
      log('onDateChange', { date, reason: change.reason })
    },
    onViewChange: (view) => {
      log('onViewChange', { view })
    },
    onSelectionChange: (selection, change) => {
      log('onSelectionChange', { selection, reason: change.reason })
    },
    onVisibleRangeChange: (range) => {
      log('onVisibleRangeChange', range)
    },
    onEventChange: (proposal) => {
      log(`onEventChange (${proposal.kind})`, {
        eventId: proposal.eventId,
        previous: proposal.previous,
        proposed: proposal.proposed,
      })
      setEvents((current) =>
        current.map((event) =>
          event.id === proposal.eventId
            ? {
                ...event,
                startsAt: proposal.proposed.start,
                endsAt: proposal.proposed.end,
                allDay: proposal.proposed.allDay,
              }
            : event,
        ),
      )
    },
    onEventCreate: (proposal) => {
      log('onEventCreate', proposal)
      setEvents((current) => [
        ...current,
        {
          id: `created-${String(current.length + 1)}`,
          title: 'New event',
          startsAt: proposal.start,
          endsAt: proposal.end,
          allDay: proposal.allDay,
          color: 'violet',
        },
      ])
    },
    onEventDelete: (request) => {
      log('onEventDelete', { eventId: request.eventId })
      setEvents((current) => current.filter((event) => event.id !== request.eventId))
    },
    onEventSelect: (eventId) => {
      log('onEventSelect', { eventId })
    },
    onSlotSelect: (selection) => {
      log('onSlotSelect', selection)
    },
    onDateClick: (info) => {
      log('onDateClick', { date: info.date, dayKey: info.dayKey })
    },
  })

  const dnd = useCalendarDnd(calendar)

  // Delete key removes the selected event (browser interaction belongs to the app, not the library).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const selected = calendar.getState().selectedEventId
      if (selected === null || (event.key !== 'Delete' && event.key !== 'Backspace')) return
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)
        return
      calendar.deleteEvent(selected)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [calendar])

  const update = (change: Partial<PlaygroundConfig>) => {
    const next = { ...config, ...change }
    if (
      eventGenerationKeys.some((key) => change[key] !== undefined && change[key] !== config[key])
    ) {
      setEvents(sampleEvents(next))
    }
    if (change.controlled === true && !config.controlled) setControlledState(calendar.getState())
    if (change.calendarSystem !== undefined && change.calendarSystem !== config.calendarSystem) {
      log('calendar system change', { from: config.calendarSystem, to: change.calendarSystem })
    }
    setConfig(next)
  }

  const applyPreset = (preset: Preset) => {
    log('preset', { id: preset.id })
    // Leaving controlled mode: release control first so navigation below commits internally.
    if (config.controlled && preset.config.controlled !== true) {
      calendar.setOptions((previous) => ({ ...previous, state: undefined }))
    }
    if (preset.date !== undefined) calendar.goToDate(new Date(`${preset.date}T12:00`))
    calendar.setView(preset.view)
    update(preset.config)
  }

  return (
    <div className="flex h-full flex-col">
      <Toolbar
        calendar={calendar}
        calendarSystems={calendarSystems}
        theme={theme}
        settingsOpen={settingsOpen}
        devtoolsOpen={devtoolsOpen}
        onCalendarSystemChange={(calendarSystem) => {
          update({ calendarSystem })
        }}
        onPreset={applyPreset}
        onToggleSettings={() => {
          setSettingsOpen((open) => !open)
        }}
        onToggleDevtools={() => {
          setDevtoolsOpen((open) => !open)
        }}
        onToggleTheme={toggleTheme}
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {settingsOpen ? (
          <aside className="border-b border-zinc-200 p-4 lg:w-72 lg:shrink-0 lg:overflow-y-auto lg:border-e lg:border-b-0 dark:border-zinc-800">
            <SettingsPanel config={config} onChange={update} />
          </aside>
        ) : null}
        <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-4 lg:p-6">
          <SelectionSummary calendar={calendar} />
          <DragDropProvider {...dnd}>
            <CalendarView
              calendar={calendar}
              eventsEnabled={config.eventsEnabled}
              fitLanes={config.fitEventLanes}
            />
            <DragOverlayChip calendar={calendar} />
          </DragDropProvider>
        </main>
        {devtoolsOpen ? (
          <aside className="border-t border-zinc-200 p-4 lg:w-[28rem] lg:shrink-0 lg:overflow-y-auto lg:border-s lg:border-t-0 dark:border-zinc-800">
            <DevtoolsPanel calendar={calendar} log={entries} onClearLog={clear} />
          </aside>
        ) : null}
      </div>
    </div>
  )
}
