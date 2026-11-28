import type { CalendarSystem } from '@day-kit/core'
import type { ReactNode } from 'react'
import type { Theme } from '../hooks/use-theme'
import { internationalScenarios, presets, type Preset } from '../presets/presets'
import type { PlaygroundCalendar, PlaygroundView } from '../utils/calendar-setup'
import { periodLabel } from '../utils/period-label'
import { buttonClass } from './field'

interface ToolbarProps {
  readonly calendar: PlaygroundCalendar
  readonly calendarSystems: readonly CalendarSystem[]
  readonly theme: Theme
  readonly settingsOpen: boolean
  readonly devtoolsOpen: boolean
  readonly onCalendarSystemChange: (calendarSystem: CalendarSystem) => void
  readonly onPreset: (preset: Preset) => void
  readonly onToggleSettings: () => void
  readonly onToggleDevtools: () => void
  readonly onToggleTheme: () => void
}

const selectClass =
  'rounded-md border border-zinc-200 bg-white px-2 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900'

function PresetSelect(props: {
  readonly label: string
  readonly items: readonly Preset[]
  readonly onPick: (preset: Preset) => void
}): ReactNode {
  return (
    <select
      className={selectClass}
      value=""
      aria-label={props.label}
      onChange={(event) => {
        const preset = props.items.find((item) => item.id === event.target.value)
        if (preset !== undefined) props.onPick(preset)
      }}
    >
      <option value="">{props.label}</option>
      {props.items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.label}
        </option>
      ))}
    </select>
  )
}

export function Toolbar(props: ToolbarProps): ReactNode {
  const { calendar } = props
  const { direction, calendarSystem } = calendar.getLocalization()
  const label = periodLabel(calendar)
  const views = calendar.getViews()
  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <div className="flex items-center gap-1" dir={direction}>
        <button
          type="button"
          className={buttonClass}
          disabled={!calendar.canNavigatePrevious()}
          onClick={calendar.previous}
        >
          {direction === 'rtl' ? '→' : '←'}
        </button>
        <button type="button" className={buttonClass} onClick={calendar.today}>
          Today
        </button>
        <button
          type="button"
          className={buttonClass}
          disabled={!calendar.canNavigateNext()}
          onClick={calendar.next}
        >
          {direction === 'rtl' ? '←' : '→'}
        </button>
      </div>
      <h1 className="min-w-40 flex-1 text-lg font-semibold" dir={direction}>
        {label}
      </h1>
      <select
        className={selectClass}
        value={calendar.getView()}
        onChange={(event) => {
          const view = views.find((candidate) => candidate === event.target.value)
          if (view !== undefined) calendar.setView(view satisfies PlaygroundView)
        }}
      >
        {views.map((view) => (
          <option key={view} value={view}>
            {view}
          </option>
        ))}
      </select>
      <select
        className={selectClass}
        value={calendarSystem}
        onChange={(event) => {
          const value = props.calendarSystems.find((system) => system === event.target.value)
          if (value !== undefined) props.onCalendarSystemChange(value)
        }}
      >
        {props.calendarSystems.map((system) => (
          <option key={system} value={system}>
            {system}
          </option>
        ))}
      </select>
      <PresetSelect label="Presets" items={presets} onPick={props.onPreset} />
      <PresetSelect label="International" items={internationalScenarios} onPick={props.onPreset} />
      <button
        type="button"
        className={buttonClass}
        aria-pressed={props.settingsOpen}
        onClick={props.onToggleSettings}
      >
        Settings
      </button>
      <button
        type="button"
        className={buttonClass}
        aria-pressed={props.devtoolsOpen}
        onClick={props.onToggleDevtools}
      >
        Devtools
      </button>
      <button type="button" className={buttonClass} onClick={props.onToggleTheme}>
        {props.theme === 'dark' ? 'Light' : 'Dark'}
      </button>
    </header>
  )
}
