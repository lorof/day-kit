import type { CalendarSystem } from './calendar-system'

export type CalendarErrorCode =
  | 'INVALID_DATE'
  | 'DATE_OUT_OF_RANGE'
  | 'CALENDAR_SYSTEM_NOT_SUPPORTED'
  | 'INVALID_TIME_ZONE'
  | 'INVALID_CALENDAR_FIELDS'
  | 'NONEXISTENT_LOCAL_TIME'
  | 'AMBIGUOUS_LOCAL_TIME'
  | 'FORMATTING_NOT_SUPPORTED'
  | 'INVALID_CONFIGURATION'

/** Base class of every error thrown by the library. */
export class CalendarError extends Error {
  readonly code: CalendarErrorCode

  constructor(code: CalendarErrorCode, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'CalendarError'
    this.code = code
  }
}

export class InvalidDateError extends CalendarError {
  constructor(label: string, options?: ErrorOptions) {
    super('INVALID_DATE', `${label} must be a valid Date instance.`, options)
    this.name = 'InvalidDateError'
  }
}

export class DateRangeError extends CalendarError {
  constructor(message: string, options?: ErrorOptions) {
    super('DATE_OUT_OF_RANGE', message, options)
    this.name = 'DateRangeError'
  }
}

export class CalendarSystemNotSupportedError extends CalendarError {
  readonly calendarSystem: string
  readonly supportedCalendarSystems: readonly CalendarSystem[]

  constructor(
    calendarSystem: string,
    engineName: string,
    supported: readonly CalendarSystem[],
    options?: ErrorOptions,
  ) {
    super(
      'CALENDAR_SYSTEM_NOT_SUPPORTED',
      `Calendar system "${calendarSystem}" is not supported by the "${engineName}" date engine. ` +
        `Supported: ${supported.join(', ')}.`,
      options,
    )
    this.name = 'CalendarSystemNotSupportedError'
    this.calendarSystem = calendarSystem
    this.supportedCalendarSystems = supported
  }
}

export class InvalidTimeZoneError extends CalendarError {
  readonly timeZone: string

  constructor(timeZone: string, options?: ErrorOptions) {
    super('INVALID_TIME_ZONE', `"${timeZone}" is not a supported IANA time zone.`, options)
    this.name = 'InvalidTimeZoneError'
    this.timeZone = timeZone
  }
}

export class InvalidCalendarFieldsError extends CalendarError {
  constructor(message: string, options?: ErrorOptions) {
    super('INVALID_CALENDAR_FIELDS', message, options)
    this.name = 'InvalidCalendarFieldsError'
  }
}

export class NonexistentLocalTimeError extends CalendarError {
  constructor(message: string) {
    super('NONEXISTENT_LOCAL_TIME', message)
    this.name = 'NonexistentLocalTimeError'
  }
}

export class AmbiguousLocalTimeError extends CalendarError {
  constructor(message: string) {
    super('AMBIGUOUS_LOCAL_TIME', message)
    this.name = 'AmbiguousLocalTimeError'
  }
}

export class FormattingNotSupportedError extends CalendarError {
  constructor(message: string) {
    super('FORMATTING_NOT_SUPPORTED', message)
    this.name = 'FormattingNotSupportedError'
  }
}

export class CalendarConfigurationError extends CalendarError {
  constructor(message: string, options?: ErrorOptions) {
    super('INVALID_CONFIGURATION', message, options)
    this.name = 'CalendarConfigurationError'
  }
}
