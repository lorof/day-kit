import { cleanup, render } from '@testing-library/svelte'
import { flushSync, tick } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { resizeAll, useFakeLayout } from './fake-layout'
import LaneRow from './lane-row.svelte'

afterEach(cleanup)

const output = (container: HTMLElement) => container.querySelector('output')?.textContent

describe('createRowLaneLimit (Svelte)', () => {
  useFakeLayout()

  it('fits lanes from the rendered bars and "+N more"', async () => {
    const bars = [
      [0, 28],
      [1, 50],
    ] as const
    const { container, rerender } = render(LaneRow, { bars })
    await tick()
    // Lane 0 at 28, lane 1 at 50: a 22 px pitch. "+N more" not rendered yet: one pitch is kept.
    expect(output(container)).toBe('6')
    await rerender({ bars, more: true })
    await tick()
    expect(output(container)).toBe('7')
  })

  it('has no limit until there is a bar to measure', async () => {
    const { container } = render(LaneRow, { bars: [] })
    await tick()
    expect(output(container)).toBe('undefined')
  })

  it('follows the row size', async () => {
    const { container } = render(LaneRow, {
      bars: [
        [0, 28],
        [1, 50],
      ],
      more: true,
    })
    await tick()
    const row = container.querySelector('[data-box="0 200"]')
    row?.setAttribute('data-box', '0 100')
    resizeAll()
    flushSync()
    expect(output(container)).toBe('2')
  })
})
