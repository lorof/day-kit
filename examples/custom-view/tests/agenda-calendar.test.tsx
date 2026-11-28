import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AgendaCalendar } from '../src/agenda-calendar'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2024-03-30T12:00:00Z'))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('custom view example (React)', () => {
  it('switches between the agenda and the month view', () => {
    render(<AgendaCalendar timeZone="UTC" />)
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      '30 Saturday',
      '31 Sunday',
      '1 Monday',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'month' }))
    expect(screen.getByRole('heading').textContent).toBe('March 2024')
    fireEvent.click(screen.getByRole('button', { name: '12' }))
    expect(screen.getAllByRole('listitem')[0]?.textContent).toBe('12 Tuesday')
  })
})
