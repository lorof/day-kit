import {
  monthViewFeature,
  weekViewFeature,
  type CalendarCoreState,
  type Clock,
  type RangeSelection,
} from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { mount } from '@vue/test-utils'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, nextTick, ref, shallowRef } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useCalendar, useCalendarState } from '../src/index'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature, weekViewFeature] as const
const clock: Clock = { now: () => new Date('2024-03-15T12:00:00Z') }
const march = new Date('2024-03-15T00:00:00Z')

describe('useCalendar (Vue)', () => {
  it('renders models and re-renders when the calendar state changes', async () => {
    const Month = defineComponent(() => {
      const calendar = useCalendar({ dateEngine, features, clock, initialState: { date: march } })
      return () =>
        h('div', [
          h('h2', calendar.getMonthModel().label),
          h('button', { onClick: calendar.next }, 'next'),
        ])
    })
    const wrapper = mount(Month)
    expect(wrapper.get('h2').text()).toBe('March 2024')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('h2').text()).toBe('April 2024')
  })

  it('follows reactive options given as a getter', async () => {
    const locale = ref('en-US')
    const Month = defineComponent(() => {
      const calendar = useCalendar(() => ({
        dateEngine,
        features,
        clock,
        locale: locale.value,
        initialState: { date: march },
      }))
      return () => h('h2', calendar.getMonthModel().label)
    })
    const wrapper = mount(Month)
    expect(wrapper.text()).toBe('March 2024')
    locale.value = 'de-DE'
    await nextTick()
    expect(wrapper.text()).toBe('März 2024')
  })

  it('supports controlled state through a ref', async () => {
    const state = shallowRef<CalendarCoreState<'month' | 'week'>>({ date: march, view: 'month' })
    const onStateChange = vi.fn((next: CalendarCoreState<'month' | 'week'>) => {
      state.value = { date: next.date, view: next.view }
    })
    const Month = defineComponent(() => {
      const calendar = useCalendar(() => ({
        dateEngine,
        features,
        clock,
        state: state.value,
        onStateChange,
      }))
      return () =>
        h('div', [
          h('h2', calendar.getMonthModel().label),
          h('button', { onClick: calendar.next }, 'next'),
        ])
    })
    const wrapper = mount(Month)
    await wrapper.get('button').trigger('click')
    expect(onStateChange).toHaveBeenCalledOnce()
    expect(wrapper.get('h2').text()).toBe('April 2024')

    // The app changes the controlled state directly; the calendar follows.
    state.value = { date: new Date('2025-01-10T00:00:00Z'), view: 'month' }
    await nextTick()
    expect(wrapper.get('h2').text()).toBe('January 2025')
  })

  it('runs option-driven transitions outside render (time-zone change keeps the civil day)', async () => {
    const timeZone = ref('UTC')
    const onDateChange = vi.fn()
    const Month = defineComponent(() => {
      const calendar = useCalendar(() => ({
        dateEngine,
        features,
        clock,
        timeZone: timeZone.value,
        initialState: { date: march },
        onDateChange,
      }))
      return () => h('time', calendar.getDate().toISOString())
    })
    const wrapper = mount(Month)
    timeZone.value = 'America/New_York'
    await nextTick()
    expect(onDateChange).toHaveBeenCalledWith(
      new Date('2024-03-15T04:00:00Z'),
      expect.objectContaining({ reason: 'time-zone-change' }),
    )
    expect(wrapper.text()).toBe('2024-03-15T04:00:00.000Z')
  })

  it('tracks model reads in computed values', async () => {
    const scope = effectScope()
    await scope.run(async () => {
      const calendar = useCalendar({ dateEngine, features, clock, initialState: { date: march } })
      const label = computed(() => calendar.getMonthModel().label)
      expect(label.value).toBe('March 2024')
      calendar.next()
      await nextTick()
      expect(label.value).toBe('April 2024')
    })
    scope.stop()
  })

  it('stops listening when the scope is disposed', () => {
    const onStateChange = vi.fn()
    const scope = effectScope()
    const result = scope.run(() => {
      const calendar = useCalendar({
        dateEngine,
        features,
        clock,
        initialState: { date: march },
        onStateChange,
      })
      return { calendar, date: useCalendarState(calendar, (state) => state.date) }
    })
    if (result === undefined) throw new Error('scope did not run')
    scope.stop()
    result.calendar.next()
    expect(result.date.value).toEqual(march)
  })

  it('renders on the server with a fixed clock', async () => {
    const Month = defineComponent(() => {
      const calendar = useCalendar({ dateEngine, features, clock, timeZone: 'America/New_York' })
      return () => h('h2', calendar.getMonthModel().label)
    })
    expect(await renderToString(h(Month))).toBe('<h2>March 2024</h2>')
  })

  it('infers the calendar type from the features and the selection mode', () => {
    const scope = effectScope()
    scope.run(() => {
      const calendar = useCalendar({ dateEngine, features, selectionMode: 'range' })
      expectTypeOf(calendar.getView()).toEqualTypeOf<'month' | 'week'>()
      expectTypeOf(calendar.getSelection()).toEqualTypeOf<RangeSelection | null>()
      const fromGetter = useCalendar(() => ({ dateEngine, features: [monthViewFeature] as const }))
      expectTypeOf(fromGetter.getView()).toEqualTypeOf<'month'>()
    })
    scope.stop()
  })
})

describe('useCalendarState (Vue)', () => {
  it('updates only when the selected slice changes', async () => {
    const scope = effectScope()
    await scope.run(async () => {
      const calendar = useCalendar({
        dateEngine,
        features,
        clock,
        initialState: { date: march },
        selectionMode: 'single',
      })
      const view = useCalendarState(calendar, (state) => state.view)
      const reads = vi.fn()
      const watched = computed(() => {
        reads()
        return view.value
      })
      expect(watched.value).toBe('month')
      calendar.next() // changes the date, not the view
      await nextTick()
      expect(watched.value).toBe('month')
      expect(reads).toHaveBeenCalledOnce()
      calendar.setView('week')
      await nextTick()
      expect(watched.value).toBe('week')
    })
    scope.stop()
  })
})
