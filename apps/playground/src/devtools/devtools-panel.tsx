import { createCalendar } from '@day-kit/core'
import { useState, type ReactNode } from 'react'
import type { LogEntry } from '../hooks/use-callback-log'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { dateEngine } from '../utils/calendar-setup'
import { cn } from '../utils/cn'

type Tab = 'state' | 'model' | 'events' | 'layout' | 'time-grid' | 'engine' | 'log'
const tabs: readonly Tab[] = ['state', 'model', 'events', 'layout', 'time-grid', 'engine', 'log']
const maxListItems = 25

/** JSON view: Dates become ISO strings and long arrays are truncated (display only). */
function toJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, entry: unknown) => {
      if (entry instanceof Date) return entry.toISOString()
      if (typeof entry === 'function') return '[function]'
      if (Array.isArray(entry) && entry.length > maxListItems) {
        const list: readonly unknown[] = entry
        return [...list.slice(0, maxListItems), `… ${String(list.length - maxListItems)} more`]
      }
      return entry
    },
    2,
  )
}

function Block(props: {
  readonly title: string
  readonly value: unknown
  readonly open?: boolean
}): ReactNode {
  const json = toJson(props.value)
  return (
    <details
      open={props.open ?? true}
      className="rounded-md border border-zinc-200 dark:border-zinc-800"
    >
      <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
        {props.title}
        <button
          type="button"
          className="rounded px-1.5 py-0.5 text-[11px] font-medium text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950"
          onClick={(event) => {
            event.preventDefault()
            void navigator.clipboard.writeText(json)
          }}
        >
          Copy JSON
        </button>
      </summary>
      <pre className="max-h-80 overflow-auto px-3 pb-3 font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
        {json}
      </pre>
    </details>
  )
}

interface Timing {
  readonly view: string
  readonly coldMs: number
  readonly memoizedMs: number
}

/** Cold vs memoized model generation for every view, on a fresh calendar with the same options. */
function measureModels(calendar: PlaygroundCalendar): readonly Timing[] {
  const fresh = createCalendar({
    ...calendar.getOptions(),
    state: undefined,
    onStateChange: undefined,
    onDateChange: undefined,
    onViewChange: undefined,
    onSelectionChange: undefined,
    onVisibleRangeChange: undefined,
  })
  return fresh.getViews().map((view) => {
    fresh.setView(view)
    const coldStart = performance.now()
    fresh.getViewModel()
    const coldMs = performance.now() - coldStart
    const warmStart = performance.now()
    fresh.getViewModel()
    return {
      view,
      coldMs: Number(coldMs.toFixed(2)),
      memoizedMs: Number((performance.now() - warmStart).toFixed(3)),
    }
  })
}

function TabContent(props: {
  readonly tab: Tab
  readonly calendar: PlaygroundCalendar
  readonly log: readonly LogEntry[]
  readonly onClearLog: () => void
}): ReactNode {
  const { calendar } = props
  const [timings, setTimings] = useState<readonly Timing[]>([])
  const date = calendar.getDate()
  const fetchRange = calendar.getVisibleRange().fetch
  switch (props.tab) {
    case 'state':
      return (
        <>
          <Block title="State" value={calendar.getState()} />
          <Block
            title="Active date"
            value={{
              iso: date.toISOString(),
              localized: calendar.formatDate(date, { dateStyle: 'full' }),
              gregorianEquivalent: `${calendar.formatDate(date, { dateStyle: 'medium' })} → ISO instant ${date.toISOString()}`,
              fields: calendar.getDateFields(date),
            }}
          />
          <Block title="Selection" value={calendar.getSelection()} />
          <Block title="Visible range" value={calendar.getVisibleRange()} />
          <Block title="Localization" value={calendar.getLocalization()} />
          <Block title="Features" value={calendar.getFeatureNames()} />
          <Block title="Options" value={calendar.getOptions()} open={false} />
        </>
      )
    case 'model':
      return (
        <>
          <button
            type="button"
            className="rounded-md border border-zinc-200 px-2 py-1 text-xs dark:border-zinc-700"
            onClick={() => {
              setTimings(measureModels(calendar))
            }}
          >
            Measure model generation
          </button>
          {timings.length > 0 ? (
            <Block title="Timings (ms): cold vs memoized" value={timings} />
          ) : null}
          <Block title="View model" value={calendar.getViewModel()} />
        </>
      )
    case 'events':
      return (
        <>
          <Block
            title={`Normalized events (${String(calendar.getEvents().length)})`}
            value={calendar.getEvents()}
          />
          <Block title="Event issues" value={calendar.getEventIssues()} />
          <Block title="Visible events" value={calendar.getVisibleEvents()} />
          <Block
            title="Daily segments (fetch range)"
            value={calendar
              .getDailyEventSegments(fetchRange)
              .filter((day) => day.segments.length > 0)}
            open={false}
          />
        </>
      )
    case 'layout': {
      const column = calendar.getTimeGrid().columns[0]
      const model = calendar.getViewModel()
      const firstWeek = model.view === 'month' ? model.months[0]?.weeks[0] : undefined
      return (
        <>
          {column === undefined ? null : (
            <Block
              title={`Timed layout (${column.dayKey})`}
              value={calendar.getTimedEventLayout(column)}
            />
          )}
          {firstWeek === undefined ? null : (
            <Block
              title="Row layout (first week)"
              value={calendar.getRowEventLayout({ days: firstWeek.days })}
            />
          )}
        </>
      )
    }
    case 'time-grid':
      return <Block title="Time grid" value={calendar.getTimeGrid()} />
    case 'engine':
      return (
        <Block
          title="Date engine"
          value={{
            name: dateEngine.name,
            supportedCalendarSystems: calendar.getSupportedCalendarSystems(),
            formattingSupported: Object.fromEntries(
              calendar
                .getSupportedCalendarSystems()
                .map((system) => [system, dateEngine.isFormattingSupported(system)]),
            ),
          }}
        />
      )
    case 'log':
      return (
        <>
          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span>
              Newest first, max 200. JSON shows Dates as ISO strings; callbacks receive Date
              objects.
            </span>
            <button
              type="button"
              className="rounded border border-zinc-200 px-1.5 dark:border-zinc-700"
              onClick={props.onClearLog}
            >
              Clear
            </button>
          </div>
          {props.log.map((entry) => (
            <Block
              key={entry.id}
              title={`${entry.time} · ${entry.name}`}
              value={JSON.parse(entry.payload) as unknown}
              open={false}
            />
          ))}
        </>
      )
  }
}

export function DevtoolsPanel(props: {
  readonly calendar: PlaygroundCalendar
  readonly log: readonly LogEntry[]
  readonly onClearLog: () => void
}): ReactNode {
  const [tab, setTab] = useState<Tab>('state')
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1">
        {tabs.map((candidate) => (
          <button
            key={candidate}
            type="button"
            className={cn(
              'rounded px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800',
              candidate === tab &&
                'bg-zinc-900 text-white hover:bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900',
            )}
            onClick={() => {
              setTab(candidate)
            }}
          >
            {candidate}
            {candidate === 'log' ? ` (${String(props.log.length)})` : ''}
          </button>
        ))}
      </div>
      <TabContent
        tab={tab}
        calendar={props.calendar}
        log={props.log}
        onClearLog={props.onClearLog}
      />
    </div>
  )
}
