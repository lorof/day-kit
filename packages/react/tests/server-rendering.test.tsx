import { monthViewFeature, type Clock } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { useCalendar } from '../src/index'

const dateEngine = createTemporalDateEngine()
const features = [monthViewFeature] as const

function Month(props: { clock: Clock }): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    clock: props.clock,
    timeZone: 'America/New_York',
    selectionMode: 'single',
  })
  const model = calendar.getMonthModel()
  return (
    <table aria-label={model.label}>
      <tbody>
        {model.weeks.map((week) => (
          <tr key={week.id}>
            {week.days.map((day) => (
              <td key={day.id} aria-current={day.isToday ? 'date' : undefined}>
                {day.label}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

describe('server rendering', () => {
  it('renders on the server and hydrates without mismatches given a fixed clock', async () => {
    const clock: Clock = { now: () => new Date('2024-03-15T12:00:00Z') }
    const html = renderToString(<Month clock={clock} />)
    expect(html).toContain('aria-label="March 2024"')
    expect(html).toContain('aria-current="date"')

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const onRecoverableError = vi.fn()
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await act(async () => {
      hydrateRoot(container, <Month clock={clock} />, { onRecoverableError })
      await Promise.resolve()
    })
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
    expect(container.innerHTML).toBe(html)
  })
})
