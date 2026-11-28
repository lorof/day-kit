import type { PlaygroundView } from '../utils/calendar-setup'
import type { PlaygroundConfig } from '../utils/playground-config'

export interface Preset {
  readonly id: string
  readonly label: string
  readonly view: PlaygroundView
  readonly config: Partial<PlaygroundConfig>
  /** ISO date to open, e.g. a calendar-specific scenario. */
  readonly date?: string
}

const pickerDefaults: Partial<PlaygroundConfig> = {
  eventsEnabled: false,
  numberOfMonths: 1,
  controlled: false,
}
const schedulerDefaults: Partial<PlaygroundConfig> = {
  eventsEnabled: true,
  selectionMode: 'none',
  controlled: false,
}

/** 16 presets: configurations of the same calendar instance. */
export const presets: readonly Preset[] = [
  {
    id: 'single',
    label: 'Single-date picker',
    view: 'month',
    config: { ...pickerDefaults, selectionMode: 'single', selectionGranularity: 'day' },
  },
  {
    id: 'multiple',
    label: 'Multiple-date picker',
    view: 'month',
    config: { ...pickerDefaults, selectionMode: 'multiple', selectionGranularity: 'day' },
  },
  {
    id: 'range',
    label: 'Date range picker',
    view: 'month',
    config: { ...pickerDefaults, selectionMode: 'range', selectionGranularity: 'day' },
  },
  {
    id: 'multi-month',
    label: 'Multi-month range picker',
    view: 'month',
    config: { ...pickerDefaults, selectionMode: 'range', numberOfMonths: 2 },
  },
  {
    id: 'month-picker',
    label: 'Month picker',
    view: 'month-picker',
    config: { ...pickerDefaults, selectionMode: 'single', selectionGranularity: 'month' },
  },
  {
    id: 'year-picker',
    label: 'Year picker',
    view: 'years',
    config: { ...pickerDefaults, selectionMode: 'single', selectionGranularity: 'year' },
  },
  {
    id: 'annual',
    label: 'Annual calendar',
    view: 'year',
    config: { ...pickerDefaults, selectionMode: 'range' },
  },
  {
    id: 'month-events',
    label: 'Monthly event calendar',
    view: 'month',
    config: { ...schedulerDefaults, numberOfMonths: 1, maxEventLanes: 3 },
  },
  {
    id: 'week-scheduler',
    label: 'Weekly scheduler',
    view: 'week',
    config: { ...schedulerDefaults, startTime: '07:00', endTime: '21:00' },
  },
  {
    id: 'day-scheduler',
    label: 'Daily scheduler',
    view: 'day',
    config: { ...schedulerDefaults, startTime: '00:00', endTime: '24:00' },
  },
  {
    id: 'controlled',
    label: 'Fully controlled calendar',
    view: 'month',
    config: { ...pickerDefaults, selectionMode: 'range', controlled: true },
  },
  {
    id: 'custom-events',
    label: 'Custom event objects',
    view: 'agenda',
    config: { ...schedulerDefaults },
  },
  {
    id: 'international',
    label: 'International calendar',
    view: 'month',
    config: {
      ...pickerDefaults,
      calendarSystem: 'hebrew',
      locale: 'he-IL',
      timeZone: 'Asia/Jerusalem',
      selectionMode: 'single',
    },
  },
  {
    id: 'overlap',
    label: 'Event overlap',
    view: 'week',
    config: { ...schedulerDefaults, overlappingEvents: true, density: 'high' },
  },
  {
    id: 'dst',
    label: 'DST transition',
    view: 'day',
    date: '2026-03-08',
    config: {
      ...schedulerDefaults,
      timeZone: 'America/New_York',
      slotDurationMinutes: 30,
      startTime: '00:00',
      endTime: '24:00',
    },
  },
  {
    id: 'custom-feature',
    label: 'Custom calendar feature (agenda)',
    view: 'agenda',
    config: { ...schedulerDefaults },
  },
]

/** International scenarios: calendar-specific dates worth seeing. */
export const internationalScenarios: readonly Preset[] = [
  {
    id: 'hebrew-leap',
    label: 'Hebrew leap month (Adar I 5784)',
    view: 'month-picker',
    date: '2024-02-15',
    config: { calendarSystem: 'hebrew', locale: 'en-US' },
  },
  {
    id: 'chinese-leap',
    label: 'Chinese leap month (2025 M06L)',
    view: 'month',
    date: '2025-08-01',
    config: { calendarSystem: 'chinese', locale: 'zh-CN' },
  },
  {
    id: 'coptic',
    label: 'Coptic 13th month',
    view: 'month',
    date: '2025-09-08',
    config: { calendarSystem: 'coptic', locale: 'en-US' },
  },
  {
    id: 'ethiopic',
    label: 'Ethiopian new year',
    view: 'month-picker',
    date: '2025-09-11',
    config: { calendarSystem: 'ethiopic', locale: 'am-ET' },
  },
  {
    id: 'ramadan',
    label: 'Ramadan (Umm al-Qura, RTL)',
    view: 'month',
    date: '2025-03-01',
    config: { calendarSystem: 'islamic-umalqura', locale: 'ar-SA' },
  },
  {
    id: 'nowruz',
    label: 'Persian new year (RTL)',
    view: 'month',
    date: '2025-03-21',
    config: { calendarSystem: 'persian', locale: 'fa-IR' },
  },
  {
    id: 'japanese-era',
    label: 'Japanese era transition (2019)',
    view: 'years',
    date: '2019-05-01',
    config: { calendarSystem: 'japanese', locale: 'ja-JP', yearCount: 6, yearStep: 6 },
  },
  {
    id: 'buddhist',
    label: 'Buddhist year numbering',
    view: 'years',
    date: '2025-06-01',
    config: { calendarSystem: 'buddhist', locale: 'th-TH' },
  },
]
