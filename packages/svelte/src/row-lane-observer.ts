// Shared by @day-kit/react, @day-kit/vue and @day-kit/svelte: the copies must stay identical
// (tests/architecture checks it). The core has no DOM, so this lives in the adapters.

export interface RowLaneLimitOptions {
  /**
   * Rendered event bars. Each carries its lane in `data-lane` (`placement.lane`).
   * Default: `'[data-lane]'`.
   */
  readonly laneSelector?: string | undefined
  /** The "+N more" element(s): their height is kept free under the lanes. Default: `'[data-lane-more]'`. */
  readonly moreSelector?: string | undefined
  /** Never fewer lanes than this. Default: 1. */
  readonly min?: number | undefined
}

/** What was measured last, so rows without bars or without "+N more" keep a stable answer. */
interface Measured {
  /** From the top of the row's content box to the top of lane 0. */
  offset?: number
  barHeight?: number
  /** Distance between the tops of two consecutive lanes (bar height plus any gap or margin). */
  pitch?: number
  /** How far "+N more" reaches below the last lane: its height plus any offset above it. */
  moreHeight?: number
}

/** Below a pixel of rounding noise, a lane still counts as fitting. */
const tolerance = 0.5

function topOfLane(bars: readonly Element[], lane: number): number | undefined {
  let top: number | undefined
  for (const bar of bars) {
    if (bar.getAttribute('data-lane') !== String(lane)) continue
    const value = bar.getBoundingClientRect().top
    top = top === undefined ? value : Math.min(top, value)
  }
  return top
}

/**
 * How many lanes fit the row, from what is rendered in it: where lane 0 starts, the distance
 * between lanes and the height of "+N more". `undefined` until there is a bar to measure, which
 * means "no limit": render every bar once, then the limit follows.
 */
export function measureRowLanes(
  row: HTMLElement,
  options: RowLaneLimitOptions,
  measured: Measured,
): number | undefined {
  const bars = Array.from(row.querySelectorAll(options.laneSelector ?? '[data-lane]'))
  const style = getComputedStyle(row)
  const rect = row.getBoundingClientRect()
  const contentTop = rect.top + row.clientTop + (Number.parseFloat(style.paddingTop) || 0)
  const contentBottom =
    rect.top + row.clientTop + row.clientHeight - (Number.parseFloat(style.paddingBottom) || 0)

  const lane0 = topOfLane(bars, 0)
  if (lane0 !== undefined) {
    measured.offset = lane0 - contentTop
    const first = bars.find((bar) => bar.getAttribute('data-lane') === '0')
    if (first !== undefined) measured.barHeight = first.getBoundingClientRect().height
    const lane1 = topOfLane(bars, 1)
    if (lane1 !== undefined) measured.pitch = lane1 - lane0
  }

  const { offset, barHeight } = measured
  if (offset === undefined || barHeight === undefined || barHeight <= 0) return undefined
  const pitch = measured.pitch ?? barHeight

  // "+N more" sits under the visible lanes; measure how far down it reaches from where the next lane
  // would start, so offsets above it (a wrapper's line box, padding) count too.
  const more = Array.from(row.querySelectorAll(options.moreSelector ?? '[data-lane-more]'))
  if (lane0 !== undefined && more.length > 0) {
    const visible = Math.max(...bars.map((bar) => Number(bar.getAttribute('data-lane')) || 0)) + 1
    const lanesEnd = lane0 + visible * pitch
    measured.moreHeight = Math.max(
      ...more.map((element) => element.getBoundingClientRect().bottom - lanesEnd),
    )
  }
  // Before any "+N more" was rendered, keep one lane's height for it.
  const moreHeight = measured.moreHeight ?? pitch
  // "+N more" starts where the next lane would, after the last lane's gap or margin: n lanes fit
  // when offset + n × pitch + moreHeight stays inside the row.
  const room = contentBottom - contentTop - offset - moreHeight
  const fits = pitch > 0 ? Math.floor((room + tolerance) / pitch) : 1
  return Math.max(options.min ?? 1, fits)
}

/**
 * Measures the row now and again whenever it resizes or its content changes (bars appear, the
 * "+N more" element shows up). Calls `onChange` only when the number changes. Returns a cleanup.
 */
export function observeRowLanes(
  row: HTMLElement,
  options: RowLaneLimitOptions,
  onChange: (lanes: number | undefined) => void,
): () => void {
  const measured: Measured = {}
  let current: number | undefined
  const update = () => {
    const next = measureRowLanes(row, options, measured)
    if (next === current) return
    current = next
    onChange(next)
  }
  update()
  const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
  resize?.observe(row)
  const mutation =
    typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(update)
  mutation?.observe(row, { childList: true, subtree: true, attributeFilter: ['data-lane'] })
  return () => {
    resize?.disconnect()
    mutation?.disconnect()
  }
}
