import type { SelectionGranularity, SelectionMode, WeekNumbering } from '@day-kit/core'
import type { ReactNode } from 'react'
import {
  inputClass,
  labelClass,
  NumberField,
  Section,
  SelectField,
  TextField,
  ToggleField,
} from '../components/field'
import { dateEngine } from '../utils/calendar-setup'
import { localeOptions, timeZoneOptions, weekdayOptions } from '../utils/catalog'
import type { EventSorting, PlaygroundConfig, WeekStart } from '../utils/playground-config'
import type { EventDensity } from '../utils/sample-events'

/** A whole number of days, negative allowed (NumberField is for positive counts). */
function IntegerField(props: {
  readonly label: string
  readonly value: number
  readonly onChange: (value: number) => void
}): ReactNode {
  return (
    <label className={labelClass}>
      {props.label}
      <input
        type="number"
        step={1}
        className={inputClass}
        value={props.value}
        onChange={(event) => {
          const value = Number(event.target.value)
          if (Number.isInteger(value)) props.onChange(value)
        }}
      />
    </label>
  )
}

/** Every calendar system the engine supports, for the "Second calendar" setting. */
const secondaryCalendarOptions = dateEngine
  .getSupportedCalendarSystems()
  .map((calendarSystem) => ({ value: calendarSystem, label: calendarSystem }))

interface SettingsPanelProps {
  readonly config: PlaygroundConfig
  readonly onChange: (change: Partial<PlaygroundConfig>) => void
}

const selectionModes: readonly { value: SelectionMode; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'single', label: 'Single' },
  { value: 'multiple', label: 'Multiple' },
  { value: 'range', label: 'Range' },
]
const granularities: readonly { value: SelectionGranularity; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]
const weekNumberings: readonly { value: WeekNumbering; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'iso', label: 'ISO 8601' },
  { value: 'locale', label: 'Locale' },
]
const densities: readonly { value: EventDensity; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
]
const sortings: readonly { value: EventSorting; label: string }[] = [
  { value: 'default', label: 'Start, longer first' },
  { value: 'title', label: 'Title' },
]

function isWeekStart(value: string): value is WeekStart {
  return weekdayOptions.some((option) => option.value === value)
}

export function SettingsPanel(props: SettingsPanelProps): ReactNode {
  const { config, onChange } = props
  const set =
    <K extends keyof PlaygroundConfig>(key: K) =>
    (value: PlaygroundConfig[K]) => {
      onChange({ [key]: value })
    }
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
      }}
    >
      <Section title="Localization">
        <SelectField
          label="Locale"
          value={config.locale}
          options={localeOptions}
          onChange={set('locale')}
        />
        <IntegerField
          label="Day adjustment"
          value={config.dayAdjustment}
          onChange={set('dayAdjustment')}
        />
        <SelectField
          label="Second calendar"
          value={config.secondaryCalendar}
          options={[
            { value: 'none', label: 'None' },
            ...secondaryCalendarOptions.filter((option) => option.value !== config.calendarSystem),
          ]}
          onChange={set('secondaryCalendar')}
        />
        {config.secondaryCalendar === 'none' ? null : (
          <SelectField
            label="Second calendar locale"
            value={config.secondaryLocale}
            options={[{ value: 'same', label: 'Same as locale' }, ...localeOptions]}
            onChange={set('secondaryLocale')}
          />
        )}
        {config.secondaryCalendar === 'none' ? null : (
          <IntegerField
            label="Second calendar day adjustment"
            value={config.secondaryDayAdjustment}
            onChange={set('secondaryDayAdjustment')}
          />
        )}
        <SelectField
          label="Time zone"
          value={config.timeZone}
          options={timeZoneOptions.map((zone) => ({ value: zone, label: zone }))}
          onChange={set('timeZone')}
        />
        <SelectField
          label="First day of week"
          value={config.weekStartsOn}
          options={weekdayOptions}
          onChange={(value) => {
            if (isWeekStart(value)) onChange({ weekStartsOn: value })
          }}
        />
        <ToggleField
          label="Workweek (Mon–Fri)"
          checked={config.workweek}
          onChange={set('workweek')}
        />
        <ToggleField
          label="Weekend Fri–Sat"
          checked={config.weekendFriday}
          onChange={set('weekendFriday')}
        />
      </Section>
      <Section title="Views">
        <SelectField
          label="Week numbers"
          value={config.weekNumbering}
          options={weekNumberings}
          onChange={set('weekNumbering')}
        />
        <ToggleField
          label="Fixed six weeks"
          checked={config.fixedWeeks}
          onChange={set('fixedWeeks')}
        />
        <ToggleField
          label="Outside days in range"
          checked={config.showOutsideDays}
          onChange={set('showOutsideDays')}
        />
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Months"
            min={1}
            value={config.numberOfMonths}
            onChange={set('numberOfMonths')}
          />
          <NumberField
            label="Month step"
            min={1}
            value={config.monthStep}
            onChange={set('monthStep')}
          />
          <NumberField label="Years" min={1} value={config.yearCount} onChange={set('yearCount')} />
          <NumberField
            label="Year step"
            min={1}
            value={config.yearStep}
            onChange={set('yearStep')}
          />
        </div>
      </Section>
      <Section title="Selection">
        <SelectField
          label="Mode"
          value={config.selectionMode}
          options={selectionModes}
          onChange={set('selectionMode')}
        />
        <SelectField
          label="Granularity"
          value={config.selectionGranularity}
          options={granularities}
          onChange={set('selectionGranularity')}
        />
        <ToggleField
          label="Required"
          checked={config.selectionRequired}
          onChange={set('selectionRequired')}
        />
        <ToggleField
          label="Disable weekends"
          checked={config.disableWeekends}
          onChange={set('disableWeekends')}
        />
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label="Min date"
            type="date"
            value={config.minDate}
            onChange={set('minDate')}
          />
          <TextField
            label="Max date"
            type="date"
            value={config.maxDate}
            onChange={set('maxDate')}
          />
          <NumberField
            label="Min range"
            value={config.minRangeLength}
            onChange={set('minRangeLength')}
          />
          <NumberField
            label="Max range"
            value={config.maxRangeLength}
            onChange={set('maxRangeLength')}
          />
          <NumberField
            label="Max selections"
            value={config.maxSelections}
            onChange={set('maxSelections')}
          />
        </div>
      </Section>
      <Section title="Events">
        <ToggleField
          label="Show events"
          checked={config.eventsEnabled}
          onChange={set('eventsEnabled')}
        />
        <ToggleField
          label="Timed events"
          checked={config.timedEvents}
          onChange={set('timedEvents')}
        />
        <ToggleField
          label="All-day events"
          checked={config.allDayEvents}
          onChange={set('allDayEvents')}
        />
        <ToggleField
          label="Multi-day events"
          checked={config.multiDayEvents}
          onChange={set('multiDayEvents')}
        />
        <ToggleField
          label="Overlapping events"
          checked={config.overlappingEvents}
          onChange={set('overlappingEvents')}
        />
        <SelectField
          label="Density"
          value={config.density}
          options={densities}
          onChange={set('density')}
        />
        <SelectField
          label="Sorting"
          value={config.eventSorting}
          options={sortings}
          onChange={set('eventSorting')}
        />
        <ToggleField
          label="Fit lanes to cell"
          checked={config.fitEventLanes}
          onChange={set('fitEventLanes')}
        />
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Lane limit"
            value={config.maxEventLanes}
            onChange={set('maxEventLanes')}
          />
          <NumberField
            label="Slot (min)"
            min={5}
            value={config.slotDurationMinutes}
            onChange={set('slotDurationMinutes')}
          />
          <NumberField
            label="Snap (min)"
            min={1}
            value={config.snapDurationMinutes}
            onChange={set('snapDurationMinutes')}
          />
          <TextField
            label="Day starts"
            type="time"
            value={config.startTime}
            onChange={set('startTime')}
          />
          <TextField
            label="Day ends"
            type="time"
            value={config.endTime === '24:00' ? '' : config.endTime}
            onChange={(value) => {
              onChange({ endTime: value === '' ? '24:00' : value })
            }}
          />
        </div>
      </Section>
      <Section title="State">
        <ToggleField
          label="Fully controlled (React state)"
          checked={config.controlled}
          onChange={set('controlled')}
        />
      </Section>
    </form>
  )
}
