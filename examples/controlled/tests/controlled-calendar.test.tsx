import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ControlledCalendar } from '../src/controlled-calendar'

afterEach(cleanup)

describe('controlled state example', () => {
  it('navigates through React state and follows direct state changes', () => {
    render(<ControlledCalendar initialDate={new Date('2024-03-15T00:00:00Z')} />)
    const heading = () => screen.getByRole('heading').textContent
    expect(heading()).toBe('March 2024')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(heading()).toBe('April 2024')
    expect(screen.getByLabelText('App state').textContent).toContain('"view": "month"')

    fireEvent.click(screen.getByRole('button', { name: 'Toggle view' }))
    expect(heading()).toMatch(/Apr/)
    expect(screen.getByLabelText('App state').textContent).toContain('"view": "week"')

    fireEvent.click(screen.getByRole('button', { name: 'Jump to 2025' }))
    expect(heading()).toMatch(/2025/)
  })
})
