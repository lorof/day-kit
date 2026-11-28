import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountRangePicker } from '../src/calendar'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  document.body.replaceChildren()
})

function dayButton(root: HTMLElement, day: string): HTMLButtonElement {
  const found = [...root.querySelectorAll<HTMLButtonElement>('.days button')].find(
    (button) => button.textContent === day && !('outside' in button.dataset),
  )
  if (found === undefined) throw new Error(`no day ${day}`)
  return found
}

describe('vanilla example', () => {
  it('renders a German month starting on Monday and selects a range through the DOM', () => {
    const root = document.createElement('div')
    document.body.append(root)
    const unmount = mountRangePicker(root, 'Europe/Berlin')

    expect(root.querySelector('h2')?.textContent).toBe('März 2024')
    expect(root.querySelector('.weekdays')?.textContent.startsWith('Mo')).toBe(true)

    dayButton(root, '11').click()
    dayButton(root, '13').click()
    const inRange = [...root.querySelectorAll<HTMLButtonElement>('[data-in-range]')]
    expect(inRange.map((button) => button.textContent)).toEqual(['11', '12', '13'])

    root.querySelectorAll<HTMLButtonElement>('.toolbar button')[1]?.click()
    expect(root.querySelector('h2')?.textContent).toBe('April 2024')
    unmount()
  })
})
