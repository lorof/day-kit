import type { SliceContext, StateSliceDefinition } from '../types/context-types'
import type { StateChange, StateChangeReason } from '../types/state-types'

export type AnyStateSlice = StateSliceDefinition<unknown, unknown>

export type PublicState = Readonly<Record<string, unknown>>

export interface StoreOptions {
  readonly state?: Readonly<Record<string, unknown>> | undefined
  readonly initialState?: Readonly<Record<string, unknown>> | undefined
  readonly onStateChange?: ((state: PublicState, change: StateChange) => void) | undefined
}

export interface CalendarStoreConfig {
  readonly slices: readonly AnyStateSlice[]
  readonly getContext: () => SliceContext
  readonly getOptions: () => StoreOptions
  /** Called after every committed transaction (e.g. to report visible-range changes). */
  readonly afterCommit: () => void
}

export type Listener = () => void

export interface CalendarStore {
  getState(): PublicState
  getSliceValue(key: string): unknown
  isControlled(key: string): boolean
  /** Proposes internal slice values. */
  update(changes: Readonly<Record<string, unknown>>, reason: StateChangeReason): void
  /** Proposes a new public state. */
  setPublicState(next: PublicState, reason: StateChangeReason): void
  reset(): void
  batch<T>(run: () => T, reason?: StateChangeReason): T
  /** Re-evaluates the public state after options changed; see design decision "switching calendar and time zone" for time-zone changes. */
  handleOptionsChange(previousContext: SliceContext): void
  subscribe(listener: Listener): () => void
  /** Notifies every subscriber, e.g. after the clock moved to a new day. */
  notifySubscribers(): void
  /** Removes every subscriber. */
  destroy(): void
}

interface DecodeCacheEntry {
  readonly value: unknown
  readonly context: SliceContext
  readonly decoded: unknown
}

interface PublicCacheEntry {
  readonly internal: unknown
  readonly context: SliceContext
  readonly value: unknown
}

function hasOwn(record: Readonly<Record<string, unknown>> | undefined, key: string): boolean {
  return record !== undefined && Object.hasOwn(record, key) && record[key] !== undefined
}

/**
 * Framework-independent state store with per-slice controlled state (design decision: state management).
 * Internal values are library-owned (design decision: native Date ownership); public values are encoded copies.
 */
export function createCalendarStore(config: CalendarStoreConfig): CalendarStore {
  const { slices, getContext, getOptions } = config
  const listeners = new Set<Listener>()
  const decodeCache = new Map<string, DecodeCacheEntry>()
  const publicCache = new Map<string, PublicCacheEntry>()

  function initialInternal(): Record<string, unknown> {
    const context = getContext()
    const initial = getOptions().initialState
    const result: Record<string, unknown> = {}
    for (const slice of slices) {
      result[slice.key] = hasOwn(initial, slice.key)
        ? slice.decode(initial?.[slice.key], context)
        : slice.getInitial(context, getOptions())
    }
    return result
  }

  let internal = initialInternal()
  let pending: Record<string, unknown> | undefined
  let pendingReason: StateChangeReason | undefined
  let depth = 0
  let snapshot: PublicState | undefined

  function isControlled(key: string): boolean {
    return hasOwn(getOptions().state, key)
  }

  function decodeControlled(slice: AnyStateSlice, context: SliceContext): unknown {
    const value = getOptions().state?.[slice.key]
    const cached = decodeCache.get(slice.key)
    if (cached !== undefined && cached.value === value && cached.context === context) {
      return cached.decoded
    }
    const decoded = slice.decode(value, context)
    decodeCache.set(slice.key, { value, context, decoded })
    return decoded
  }

  /**
   * The committed effective value: controlled values win over internal ones. When a slice stops
   * being controlled, the calendar continues from its last controlled value (as React inputs do).
   */
  function committedValue(slice: AnyStateSlice, context: SliceContext): unknown {
    if (isControlled(slice.key)) return decodeControlled(slice, context)
    const lastControlled = decodeCache.get(slice.key)
    if (lastControlled !== undefined) {
      decodeCache.delete(slice.key)
      internal = { ...internal, [slice.key]: lastControlled.decoded }
    }
    return internal[slice.key]
  }

  function effectiveValue(slice: AnyStateSlice, context: SliceContext): unknown {
    if (pending !== undefined && Object.hasOwn(pending, slice.key)) return pending[slice.key]
    return committedValue(slice, context)
  }

  function findSlice(key: string): AnyStateSlice {
    const slice = slices.find((candidate) => candidate.key === key)
    if (slice === undefined) throw new Error(`Unknown state slice "${key}".`)
    return slice
  }

  function encode(slice: AnyStateSlice, value: unknown, context: SliceContext): unknown {
    const cached = publicCache.get(slice.key)
    if (
      cached !== undefined &&
      cached.context === context &&
      slice.equals(cached.internal, value, context)
    ) {
      return cached.value
    }
    const encoded = slice.encode(value, context)
    publicCache.set(slice.key, { internal: value, context, value: encoded })
    return encoded
  }

  function buildSnapshot(context: SliceContext): PublicState {
    const next: Record<string, unknown> = {}
    let changed = snapshot === undefined
    for (const slice of slices) {
      const value = encode(slice, committedValue(slice, context), context)
      next[slice.key] = value
      if (!changed && snapshot?.[slice.key] !== value) changed = true
    }
    if (!changed && snapshot !== undefined) return snapshot
    snapshot = Object.freeze(next)
    return snapshot
  }

  function notifySubscribers(previous: PublicState | undefined): void {
    const next = buildSnapshot(getContext())
    if (next === previous) return
    for (const listener of [...listeners]) listener()
  }

  function begin(reason: StateChangeReason | undefined): void {
    if (depth === 0) {
      pending = {}
      pendingReason = reason
    } else {
      pendingReason ??= reason
    }
    depth++
  }

  function end(): void {
    depth--
    if (depth > 0) return
    const proposals = pending ?? {}
    const reason = pendingReason ?? 'set-state'
    pending = undefined
    pendingReason = undefined
    commit(proposals, reason, new Set())
  }

  /**
   * Commits proposals: uncontrolled slices are written, callbacks receive every changed public value.
   * `forced` slices report a change even when their internal value is equal (time-zone change).
   */
  function commit(
    proposals: Readonly<Record<string, unknown>>,
    reason: StateChangeReason,
    forced: ReadonlySet<string>,
  ): void {
    const context = getContext()
    const previousSnapshot = snapshot ?? buildSnapshot(context)
    const changedSlices = slices.filter(
      (slice) =>
        Object.hasOwn(proposals, slice.key) &&
        (forced.has(slice.key) ||
          !slice.equals(committedValue(slice, context), proposals[slice.key], context)),
    )
    if (changedSlices.length === 0) return

    const nextInternal = { ...internal }
    for (const slice of changedSlices) {
      if (!isControlled(slice.key)) nextInternal[slice.key] = proposals[slice.key]
    }
    internal = nextInternal

    const proposedState: Record<string, unknown> = { ...previousSnapshot }
    for (const slice of changedSlices) {
      proposedState[slice.key] = slice.encode(proposals[slice.key], context)
    }
    const change: StateChange = { changed: changedSlices.map((slice) => slice.key), reason }
    const options = getOptions()
    for (const slice of changedSlices) {
      slice.notify?.(proposedState[slice.key], change, options)
    }
    options.onStateChange?.(Object.freeze(proposedState), change)

    notifySubscribers(previousSnapshot)
    config.afterCommit()
  }

  function update(changes: Readonly<Record<string, unknown>>, reason: StateChangeReason): void {
    begin(reason)
    try {
      const context = getContext()
      for (const [key, value] of Object.entries(changes)) {
        const slice = findSlice(key)
        if (
          pending !== undefined &&
          !slice.equals(effectiveValue(slice, context), value, context)
        ) {
          pending[key] = value
        }
      }
    } finally {
      end()
    }
  }

  return {
    getState: () => buildSnapshot(getContext()),

    getSliceValue: (key) => effectiveValue(findSlice(key), getContext()),

    isControlled,

    update,

    setPublicState(next, reason) {
      const context = getContext()
      const changes: Record<string, unknown> = {}
      for (const slice of slices) {
        if (Object.hasOwn(next, slice.key))
          changes[slice.key] = slice.decode(next[slice.key], context)
      }
      update(changes, reason)
    },

    reset() {
      const initial = initialInternal()
      update(initial, 'reset')
    },

    batch(run, reason) {
      begin(reason)
      try {
        return run()
      } finally {
        end()
      }
    },

    handleOptionsChange(previousContext) {
      const context = getContext()
      const previousSnapshot = snapshot
      if (previousContext.settings.timeZone !== context.settings.timeZone) {
        // Design decision "switching calendar and time zone": day-valued state keeps its civil-day identity across time-zone changes.
        const proposals: Record<string, unknown> = {}
        const forced = new Set<string>()
        for (const slice of slices) {
          const before = committedValue(slice, previousContext)
          proposals[slice.key] = before
          // Encode under the previous context: the snapshot may already reflect the new options
          // (e.g. read during a framework render after setOptions(…, { notify: false })).
          const previousPublic = slice.encode(before, previousContext)
          const nextPublic = slice.encode(before, context)
          const isEqual =
            slice.isPublicEqual?.(previousPublic, nextPublic) ??
            isSamePublicValue(previousPublic, nextPublic)
          if (!isEqual) forced.add(slice.key)
        }
        const changed = Object.fromEntries(
          Object.entries(proposals).filter(([key]) => forced.has(key)),
        )
        commit(changed, 'time-zone-change', forced)
        if (Object.keys(changed).length > 0) return
      }
      notifySubscribers(previousSnapshot)
      config.afterCommit()
    },

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    notifySubscribers() {
      for (const listener of [...listeners]) listener()
    },

    destroy() {
      listeners.clear()
    },
  }
}

function isSamePublicValue(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  return Object.is(a, b)
}
