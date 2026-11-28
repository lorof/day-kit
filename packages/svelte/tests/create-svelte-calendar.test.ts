import type { RangeSelection } from '@day-kit/core'
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte'
import { flushSync, tick } from 'svelte'
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createSvelteCalendar } from '../src/index'
import Controlled from './controlled.svelte'
import { dateEngine, features } from './fixtures'
import Month from './month.svelte'
import StateSlice from './state-slice.svelte'

afterEach(cleanup)

describe('createSvelteCalendar (Svelte)', () => {
  it('renders models and re-renders when the calendar state changes', async () => {
    render(Month)
    expect(screen.getByRole('heading').textContent).toBe('March 2024')
    await fireEvent.click(screen.getByRole('button', { name: 'next' }))
    expect(screen.getByRole('heading').textContent).toBe('April 2024')
  })

  it('follows reactive props read through the options getter', async () => {
    const { rerender } = render(Month, { locale: 'en-US' })
    await rerender({ locale: 'de-DE' })
    expect(screen.getByRole('heading').textContent).toBe('März 2024')
  })

  it('supports controlled state', async () => {
    const onChange = vi.fn()
    render(Controlled, { onChange })
    await fireEvent.click(screen.getByRole('button', { name: 'next' }))
    expect(onChange).toHaveBeenCalledOnce()
    expect(screen.getByRole('heading').textContent).toBe('April 2024')
    await fireEvent.click(screen.getByRole('button', { name: 'jump' }))
    expect(screen.getByRole('heading').textContent).toBe('January 2025')
  })

  it('runs option-driven transitions after rendering (time-zone change keeps the civil day)', async () => {
    const onDateChange = vi.fn()
    const { rerender } = render(Month, { timeZone: 'UTC', onDateChange })
    await rerender({ timeZone: 'America/New_York', onDateChange })
    await tick() // the transition runs in a microtask
    flushSync()
    expect(onDateChange).toHaveBeenCalledWith(
      new Date('2024-03-15T04:00:00Z'),
      expect.objectContaining({ reason: 'time-zone-change' }),
    )
    expect(screen.getByRole('time').textContent).toBe('2024-03-15T04:00:00.000Z')
  })

  it('infers the calendar type from the features and the selection mode', () => {
    const calendar = createSvelteCalendar({ dateEngine, features, selectionMode: 'range' })
    expectTypeOf(calendar.getView()).toEqualTypeOf<'month' | 'week'>()
    expectTypeOf(calendar.getSelection()).toEqualTypeOf<RangeSelection | null>()
    const fromGetter = createSvelteCalendar(() => ({ dateEngine, features }))
    expectTypeOf(fromGetter.getView()).toEqualTypeOf<'month' | 'week'>()
  })
})

describe('fromCalendar (Svelte)', () => {
  it('updates only when the selected slice changes', async () => {
    const onRender = vi.fn()
    render(StateSlice, { onRender })
    expect(onRender).toHaveBeenLastCalledWith('month')
    const renders = onRender.mock.calls.length
    await fireEvent.click(screen.getByRole('button', { name: 'next' })) // date only
    expect(onRender.mock.calls.length).toBe(renders)
    await fireEvent.click(screen.getByRole('button', { name: 'week' }))
    expect(onRender).toHaveBeenLastCalledWith('week')
    expect(screen.getByText('week', { selector: 'p' })).toBeDefined()
  })
})
