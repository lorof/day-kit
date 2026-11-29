import { act, cleanup, render } from '@testing-library/react'
import { useRef, type ReactNode } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { useRowLaneLimit } from '../src/index'
import { resizeAll, useFakeLayout } from './fake-layout'

afterEach(cleanup)

/** A row of 200 px: bars of 20 px at the given tops, an optional 16 px "+N more". */
function Row(props: { bars: readonly (readonly [number, number])[]; more?: boolean }): ReactNode {
  const row = useRef<HTMLDivElement>(null)
  const lanes = useRowLaneLimit(row)
  return (
    <div ref={row} data-box="0 200">
      <output>{String(lanes)}</output>
      {props.bars.map(([lane, top]) => (
        <div key={lane} data-lane={lane} data-box={`${String(top)} 20`} />
      ))}
      {props.more === true ? <div data-lane-more="" data-box="72 16" /> : null}
    </div>
  )
}

const output = (container: HTMLElement) => container.querySelector('output')?.textContent

describe('useRowLaneLimit (React)', () => {
  useFakeLayout()

  it('fits lanes from the rendered bars and "+N more"', async () => {
    const bars = [
      [0, 28],
      [1, 50],
    ] as const
    const { container, rerender } = render(<Row bars={bars} />)
    // Lane 0 at 28, lane 1 at 50: a 22 px pitch. "+N more" not rendered yet: one pitch is kept.
    expect(output(container)).toBe('6')
    // The "+N more" appears: the mutation observer re-measures it (16 px), one more lane fits.
    rerender(<Row bars={bars} more />)
    await act(() => Promise.resolve())
    expect(output(container)).toBe('7')
  })

  it('has no limit until there is a bar to measure', () => {
    const { container } = render(<Row bars={[]} />)
    expect(output(container)).toBe('undefined')
  })

  it('follows the row size', () => {
    const { container } = render(
      <Row
        bars={[
          [0, 28],
          [1, 50],
        ]}
        more
      />,
    )
    const row = container.firstElementChild
    row?.setAttribute('data-box', '0 100')
    act(resizeAll)
    expect(output(container)).toBe('2')
    row?.setAttribute('data-box', '0 10')
    act(resizeAll)
    expect(output(container)).toBe('1')
  })

  it('renders on the server without a DOM', () => {
    expect(renderToString(<Row bars={[[0, 28]]} />)).toContain('<output>undefined</output>')
  })
})
