/** The subscription surface of a calendar instance. */
export interface CalendarStateSource<TState> {
  readonly getState: () => TState
  readonly subscribe: (listener: () => void) => () => void
}
