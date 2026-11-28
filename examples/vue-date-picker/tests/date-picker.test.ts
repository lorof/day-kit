import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DatePicker from '../src/date-picker.vue'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-15T12:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Vue date picker example', () => {
  it('renders the current month, selects a day and navigates', async () => {
    const wrapper = mount(DatePicker, { props: { timeZone: 'America/New_York' } })
    expect(wrapper.get('h2').text()).toBe('March 2024')

    await wrapper.get('[aria-label^="Wednesday, March 20, 2024"]').trigger('click')
    expect(wrapper.emitted('change')?.at(-1)).toEqual([new Date('2024-03-20T04:00:00Z')])
    expect(
      wrapper.get('[aria-label^="Wednesday, March 20, 2024"]').attributes('aria-pressed'),
    ).toBe('true')

    await wrapper.get('[aria-label="Next month"]').trigger('click')
    expect(wrapper.get('h2').text()).toBe('April 2024')

    // Reactive options: a new time zone prop re-renders with the same civil month.
    await wrapper.setProps({ timeZone: 'Asia/Tokyo' })
    expect(wrapper.get('h2').text()).toBe('April 2024')
  })
})
