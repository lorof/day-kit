/** Source of the current time. Inject a fixed clock for tests and SSR. */
export interface Clock {
  now(): Date
}
