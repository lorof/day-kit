export type StateChangeReason =
  | 'set-state'
  | 'reset'
  | 'navigate'
  | 'go-to-date'
  | 'today'
  | 'set-view'
  | 'time-zone-change'
  | 'select'
  | 'deselect'
  | 'clear-selection'
  | 'set-selection'
  | 'range-preview'
  | 'selection-mode-change'
  | 'event-select'
  | 'interaction-preview'
  | (string & Record<never, never>)

export interface StateChange<TKey extends string = string> {
  /** Slices whose public value changed. */
  readonly changed: readonly TKey[]
  readonly reason: StateChangeReason
}

export interface CalendarCoreState<TView extends string> {
  /** The active date anchor: start of a civil day in the configured time zone. */
  readonly date: Date
  readonly view: TView
}
