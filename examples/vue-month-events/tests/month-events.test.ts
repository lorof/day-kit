import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { CalendarItem } from '../src/calendar'
import MonthEvents from '../src/month-events.vue'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

const day = (n: number) => new Date(Date.UTC(2024, 2, n))
const events: CalendarItem[] = ['a', 'b', 'c', 'd'].map((id) => ({
  id,
  title: id.toUpperCase(),
  start: day(13),
  end: day(14),
  allDay: true,
}))

describe('Vue month with events example', () => {
  it('renders every event with its lane until the cells are measured', async () => {
    // jsdom has no layout: nothing is measured, so there is no limit and nothing is hidden.
    const wrapper = mount(MonthEvents, { props: { events, timeZone: 'UTC' } })
    await nextTick()
    expect(wrapper.get('h2').text()).toBe('March 2024')
    expect(wrapper.findAll('.week')).toHaveLength(6)
    const lanes = wrapper.findAll('[data-lane]').map((bar) => bar.attributes('data-lane'))
    expect(lanes).toEqual(['0', '1', '2', '3'])
    expect(wrapper.find('[data-lane-more]').exists()).toBe(false)
  })
})
