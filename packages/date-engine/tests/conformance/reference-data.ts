import type { CalendarDateInput, CalendarSystem } from '../../src/index'

/**
 * Independently verified reference dates (published calendars, tzdb rules), not values
 * produced by the engine under test. `iso` is the proleptic ISO-8601 date.
 */
export interface CalendarReferenceDate {
  readonly calendarSystem: CalendarSystem
  readonly input: CalendarDateInput
  readonly iso: string
  readonly source: string
  readonly era?: string
  readonly eraYear?: number
}

export const calendarReferenceDates: readonly CalendarReferenceDate[] = [
  // Hebrew: Rosh Hashanah 5785, Adar I and Adar II of leap year 5784 (Purim 14 Adar II = 2024-03-24).
  {
    calendarSystem: 'hebrew',
    input: { year: 5785, monthCode: 'M01', day: 1 },
    iso: '2024-10-03',
    source: 'Rosh Hashanah 5785',
  },
  {
    calendarSystem: 'hebrew',
    input: { year: 5784, monthCode: 'M05L', day: 1 },
    iso: '2024-02-10',
    source: '1 Adar I 5784',
  },
  {
    calendarSystem: 'hebrew',
    input: { year: 5784, monthCode: 'M06', day: 14 },
    iso: '2024-03-24',
    source: 'Purim 5784',
  },
  // Chinese / Dangi: lunar new year and the 2025 leap sixth month.
  {
    calendarSystem: 'chinese',
    input: { year: 2024, monthCode: 'M01', day: 1 },
    iso: '2024-02-10',
    source: 'Chinese New Year 2024',
  },
  {
    calendarSystem: 'chinese',
    input: { year: 2025, monthCode: 'M01', day: 1 },
    iso: '2025-01-29',
    source: 'Chinese New Year 2025',
  },
  {
    calendarSystem: 'chinese',
    input: { year: 2025, monthCode: 'M06L', day: 1 },
    iso: '2025-07-25',
    source: 'Leap 6th month 2025',
  },
  {
    calendarSystem: 'dangi',
    input: { year: 2025, monthCode: 'M01', day: 1 },
    iso: '2025-01-29',
    source: 'Seollal 2025',
  },
  // Japanese era transitions.
  {
    calendarSystem: 'japanese',
    input: { era: 'reiwa', eraYear: 1, monthCode: 'M05', day: 1 },
    iso: '2019-05-01',
    era: 'reiwa',
    eraYear: 1,
    source: 'Reiwa era start',
  },
  {
    calendarSystem: 'japanese',
    input: { era: 'heisei', eraYear: 31, monthCode: 'M04', day: 30 },
    iso: '2019-04-30',
    era: 'heisei',
    eraYear: 31,
    source: 'Last day of Heisei',
  },
  {
    calendarSystem: 'japanese',
    input: { era: 'heisei', eraYear: 1, monthCode: 'M01', day: 8 },
    iso: '1989-01-08',
    era: 'heisei',
    eraYear: 1,
    source: 'Heisei era start',
  },
  {
    calendarSystem: 'japanese',
    input: { era: 'showa', eraYear: 64, monthCode: 'M01', day: 7 },
    iso: '1989-01-07',
    era: 'showa',
    eraYear: 64,
    source: 'Last day of Showa',
  },
  // Persian: Nowruz.
  {
    calendarSystem: 'persian',
    input: { year: 1403, monthCode: 'M01', day: 1 },
    iso: '2024-03-20',
    source: 'Nowruz 1403',
  },
  {
    calendarSystem: 'persian',
    input: { year: 1404, monthCode: 'M01', day: 1 },
    iso: '2025-03-21',
    source: 'Nowruz 1404',
  },
  // Coptic / Ethiopian new year (Sept 12 before a Gregorian leap year, Sept 11 otherwise).
  {
    calendarSystem: 'coptic',
    input: { year: 1740, monthCode: 'M01', day: 1 },
    iso: '2023-09-12',
    source: 'Nayrouz 1740',
  },
  {
    calendarSystem: 'coptic',
    input: { year: 1741, monthCode: 'M01', day: 1 },
    iso: '2024-09-11',
    source: 'Nayrouz 1741',
  },
  {
    calendarSystem: 'ethiopic',
    input: { year: 2016, monthCode: 'M01', day: 1 },
    iso: '2023-09-12',
    source: 'Enkutatash 2016',
  },
  {
    calendarSystem: 'ethiopic',
    input: { year: 2017, monthCode: 'M01', day: 1 },
    iso: '2024-09-11',
    source: 'Enkutatash 2017',
  },
  {
    calendarSystem: 'ethioaa',
    input: { year: 7517, monthCode: 'M01', day: 1 },
    iso: '2024-09-11',
    source: 'Amete Alem = Amete Mihret + 5500',
  },
  // Islamic calendars.
  {
    calendarSystem: 'islamic-umalqura',
    input: { year: 1445, monthCode: 'M09', day: 1 },
    iso: '2024-03-11',
    source: '1 Ramadan 1445 (Umm al-Qura)',
  },
  {
    calendarSystem: 'islamic-civil',
    input: { year: 1, monthCode: 'M01', day: 1 },
    iso: '0622-07-19',
    source: 'Friday epoch (Julian 622-07-16)',
  },
  {
    calendarSystem: 'islamic-tbla',
    input: { year: 1, monthCode: 'M01', day: 1 },
    iso: '0622-07-18',
    source: 'Thursday epoch (Julian 622-07-15)',
  },
  // Indian national calendar: 1 Chaitra (Mar 21 in Gregorian leap years, Mar 22 otherwise).
  {
    calendarSystem: 'indian',
    input: { year: 1945, monthCode: 'M01', day: 1 },
    iso: '2023-03-22',
    source: '1 Chaitra 1945',
  },
  {
    calendarSystem: 'indian',
    input: { year: 1946, monthCode: 'M01', day: 1 },
    iso: '2024-03-21',
    source: '1 Chaitra 1946',
  },
  // Year numbering.
  {
    calendarSystem: 'buddhist',
    input: { year: 2567, monthCode: 'M01', day: 1 },
    iso: '2024-01-01',
    era: 'be',
    eraYear: 2567,
    source: 'BE = CE + 543',
  },
  {
    calendarSystem: 'roc',
    input: { year: 113, monthCode: 'M01', day: 1 },
    iso: '2024-01-01',
    era: 'roc',
    eraYear: 113,
    source: 'Minguo = CE - 1911',
  },
  {
    calendarSystem: 'roc',
    input: { era: 'broc', eraYear: 1, monthCode: 'M06', day: 1 },
    iso: '1911-06-01',
    era: 'broc',
    eraYear: 1,
    source: 'Year before Minguo 1',
  },
  {
    calendarSystem: 'gregory',
    input: { year: 2024, monthCode: 'M02', day: 29 },
    iso: '2024-02-29',
    era: 'ce',
    eraYear: 2024,
    source: 'Gregorian leap day',
  },
  {
    calendarSystem: 'gregory',
    input: { era: 'bce', eraYear: 1, monthCode: 'M01', day: 1 },
    iso: '0000-01-01',
    era: 'bce',
    eraYear: 1,
    source: '1 BCE = ISO year 0',
  },
  {
    calendarSystem: 'iso8601',
    input: { year: 2024, month: 2, day: 29 },
    iso: '2024-02-29',
    source: 'ISO leap day',
  },
]

/** Years with a known number of months. */
export const monthCountReferences: readonly {
  calendarSystem: CalendarSystem
  isoDateInYear: string
  monthsInYear: number
  monthCodes?: readonly string[]
}[] = [
  { calendarSystem: 'gregory', isoDateInYear: '2024-06-01', monthsInYear: 12 },
  {
    calendarSystem: 'hebrew',
    isoDateInYear: '2024-03-01',
    monthsInYear: 13,
    monthCodes: [
      'M01',
      'M02',
      'M03',
      'M04',
      'M05',
      'M05L',
      'M06',
      'M07',
      'M08',
      'M09',
      'M10',
      'M11',
      'M12',
    ],
  },
  { calendarSystem: 'hebrew', isoDateInYear: '2025-03-01', monthsInYear: 12 },
  {
    calendarSystem: 'chinese',
    isoDateInYear: '2025-08-01',
    monthsInYear: 13,
    monthCodes: [
      'M01',
      'M02',
      'M03',
      'M04',
      'M05',
      'M06',
      'M06L',
      'M07',
      'M08',
      'M09',
      'M10',
      'M11',
      'M12',
    ],
  },
  { calendarSystem: 'coptic', isoDateInYear: '2024-06-01', monthsInYear: 13 },
  { calendarSystem: 'ethiopic', isoDateInYear: '2024-06-01', monthsInYear: 13 },
  { calendarSystem: 'islamic-umalqura', isoDateInYear: '2024-06-01', monthsInYear: 12 },
  { calendarSystem: 'persian', isoDateInYear: '2024-06-01', monthsInYear: 12 },
]

export interface DayLengthReference {
  readonly timeZone: string
  readonly isoDate: string
  readonly hours: number
  /** ISO instant of the first moment of the day. */
  readonly start: string
}

/** Civil-day lengths from tzdb rules. */
export const dayLengthReferences: readonly DayLengthReference[] = [
  { timeZone: 'UTC', isoDate: '2026-03-08', hours: 24, start: '2026-03-08T00:00:00.000Z' },
  {
    timeZone: 'America/New_York',
    isoDate: '2026-03-08',
    hours: 23,
    start: '2026-03-08T05:00:00.000Z',
  },
  {
    timeZone: 'America/New_York',
    isoDate: '2026-11-01',
    hours: 25,
    start: '2026-11-01T04:00:00.000Z',
  },
  {
    timeZone: 'Europe/Berlin',
    isoDate: '2026-03-29',
    hours: 23,
    start: '2026-03-28T23:00:00.000Z',
  },
  {
    timeZone: 'Europe/Berlin',
    isoDate: '2026-10-25',
    hours: 25,
    start: '2026-10-24T22:00:00.000Z',
  },
  {
    timeZone: 'Australia/Lord_Howe',
    isoDate: '2026-04-05',
    hours: 24.5,
    start: '2026-04-04T13:00:00.000Z',
  },
  {
    timeZone: 'Australia/Lord_Howe',
    isoDate: '2026-10-04',
    hours: 23.5,
    start: '2026-10-03T13:30:00.000Z',
  },
  {
    timeZone: 'Asia/Kathmandu',
    isoDate: '2026-06-01',
    hours: 24,
    start: '2026-05-31T18:15:00.000Z',
  },
  {
    timeZone: 'Asia/Tashkent',
    isoDate: '2026-06-01',
    hours: 24,
    start: '2026-05-31T19:00:00.000Z',
  },
  // Chile starts DST at local midnight: the day begins at 01:00.
  {
    timeZone: 'America/Santiago',
    isoDate: '2026-09-06',
    hours: 23,
    start: '2026-09-06T04:00:00.000Z',
  },
]

/** Offset transitions from tzdb rules. */
export const transitionReferences: readonly {
  timeZone: string
  from: string
  to: string
  transitions: readonly string[]
}[] = [
  {
    timeZone: 'America/New_York',
    from: '2026-01-01T00:00:00.000Z',
    to: '2027-01-01T00:00:00.000Z',
    transitions: ['2026-03-08T07:00:00.000Z', '2026-11-01T06:00:00.000Z'],
  },
  {
    timeZone: 'Australia/Lord_Howe',
    from: '2026-01-01T00:00:00.000Z',
    to: '2027-01-01T00:00:00.000Z',
    transitions: ['2026-04-04T15:00:00.000Z', '2026-10-03T15:30:00.000Z'],
  },
  {
    timeZone: 'Asia/Tashkent',
    from: '2026-01-01T00:00:00.000Z',
    to: '2027-01-01T00:00:00.000Z',
    transitions: [],
  },
  {
    timeZone: 'UTC',
    from: '2026-01-01T00:00:00.000Z',
    to: '2027-01-01T00:00:00.000Z',
    transitions: [],
  },
]

export const timeZonesUnderTest: readonly string[] = [
  'UTC',
  'America/New_York',
  'Europe/Berlin',
  'Asia/Tashkent',
  'Asia/Kathmandu',
  'Australia/Lord_Howe',
  'Pacific/Apia',
]
