import type { CalendarDateFields } from '@day-kit/date-engine'
import type { StateChange } from './state-types'

export type SelectionMode = 'none' | 'single' | 'multiple' | 'range'

/** The calendar period one selection value stands for. */
export type SelectionGranularity = 'day' | 'month' | 'year'

/**
 * An inclusive range of calendar periods. `start` and `end` are the starts of the first and last
 * selected periods; `end` is null while the range is incomplete.
 */
export type RangeSelection = { readonly start: Date; readonly end: Date | null } | null

export type SelectionValue<TMode extends SelectionMode> = TMode extends 'single'
  ? Date | null
  : TMode extends 'multiple'
    ? readonly Date[]
    : TMode extends 'range'
      ? RangeSelection
      : null

/** What happens when a range would include disabled dates. */
export type RangeDisabledPolicy =
  /** The range may contain disabled dates (they stay disabled and unselectable themselves). */
  | 'allow'
  /** The range end is not accepted. */
  | 'reject'
  /** The range ends at the last selectable period before the first disabled one. */
  | 'truncate'

export interface DisabledDateContext {
  readonly fields: CalendarDateFields
  readonly dayKey: string
  readonly granularity: SelectionGranularity
  /** Whether the day is a weekend day under the configured `weekendDays` / locale. */
  readonly isWeekend: boolean
}

export interface SelectionOptions<TMode extends SelectionMode> {
  /** Default: `'none'`. Changing it at runtime clears the selection. */
  readonly selectionMode?: TMode | undefined
  /** Default: `'day'`. */
  readonly selectionGranularity?: SelectionGranularity | undefined
  /** When true, the selection cannot become empty through user actions. */
  readonly selectionRequired?: boolean | undefined
  /** Disables civil days (receives the start of the day). Keep the function reference stable. */
  readonly isDateDisabled?: ((date: Date, context: DisabledDateContext) => boolean) | undefined
  /** Inclusive minimum number of periods in a completed range. */
  readonly minRangeLength?: number | undefined
  /** Inclusive maximum number of periods in a completed range. */
  readonly maxRangeLength?: number | undefined
  /** Maximum number of values in multiple mode. */
  readonly maxSelections?: number | undefined
  /** Default: `'allow'`. */
  readonly rangeDisabledPolicy?: RangeDisabledPolicy | undefined
  readonly onSelectionChange?:
    ((value: SelectionValue<TMode>, change: StateChange) => void) | undefined
}

export interface SelectionState<TMode extends SelectionMode> {
  readonly selection: SelectionValue<TMode>
  /** The hovered or focused end of an incomplete range, for previews. */
  readonly rangePreview: Date | null
}

/** Selection methods on every calendar instance. Safe to destructure. */
export interface SelectionApi<TMode extends SelectionMode> {
  /** Applies the mode's selection behaviour to the period containing `date`. */
  readonly select: (date: Date) => void
  readonly deselect: (date: Date) => void
  readonly clearSelection: () => void
  readonly setSelection: (value: SelectionValue<TMode>) => void
  readonly getSelection: () => SelectionValue<TMode>
  readonly isSelected: (date: Date) => boolean
  /** Whether the period containing `date` can be selected. */
  readonly isSelectable: (date: Date) => boolean
  readonly setRangePreview: (date: Date | null) => void
}
