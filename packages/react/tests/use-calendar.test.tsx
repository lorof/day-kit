import { createCalendar, monthViewFeature, type Clock, type StateChange } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { act, render, screen } from '@testing-library/react'
import { StrictMode, useState, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useCalendar, useCalendarState } from '../src/index'

const dateEngine = createTemporalDateEngine()
const features = [monthViewFeature] as const
const clock: Clock = { now: () => new Date('2024-03-15T12:00:00Z') }

function MonthLabel(props: {
  locale?: string
  timeZone?: string
  onRender?: () => void
  onDateChange?: (date: Date, change: StateChange) => void
  onIdentity?: (calendar: object) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    clock,
    locale: props.locale,
    timeZone: props.timeZone,
    onDateChange: props.onDateChange,
  })
  props.onRender?.()
  props.onIdentity?.(calendar)
  return (
    <div>
      <span data-testid="label">{calendar.getMonthModel().label}</span>
      <span data-testid="date">{calendar.getDate().toISOString()}</span>
      <button onClick={calendar.next}>next</button>
    </div>
  )
}

describe('useCalendar', () => {
  it('keeps a stable instance and re-renders on state changes', () => {
    const identities = new Set<object>()
    render(<MonthLabel onIdentity={(calendar) => identities.add(calendar)} />)
    expect(screen.getByTestId('label').textContent).toBe('March 2024')
    act(() => {
      screen.getByText('next').click()
    })
    expect(screen.getByTestId('label').textContent).toBe('April 2024')
    expect(identities.size).toBe(1)
  })

  it('applies option updates in the same render', () => {
    const { rerender } = render(<MonthLabel locale="en-US" />)
    rerender(<MonthLabel locale="de-DE" />)
    expect(screen.getByTestId('label').textContent).toBe('März 2024')
  })

  it('runs option-driven transitions after render, not during it', () => {
    const changes: string[] = []
    let rendering = false
    function Probe(props: { timeZone: string }): ReactNode {
      rendering = true
      const node = (
        <MonthLabel
          timeZone={props.timeZone}
          onDateChange={(date, change) => {
            expect(rendering).toBe(false)
            changes.push(`${change.reason}:${date.toISOString()}`)
          }}
        />
      )
      rendering = false
      return node
    }
    const { rerender } = render(<Probe timeZone="UTC" />)
    rerender(<Probe timeZone="Asia/Tashkent" />)
    expect(changes).toEqual(['time-zone-change:2024-03-14T19:00:00.000Z'])
    expect(screen.getByTestId('date').textContent).toBe('2024-03-14T19:00:00.000Z')
  })

  it('calls the latest callbacks (no stale closures)', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<MonthLabel onDateChange={first} />)
    rerender(<MonthLabel onDateChange={second} />)
    act(() => {
      screen.getByText('next').click()
    })
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('works in Strict Mode without duplicate callbacks', () => {
    const onDateChange = vi.fn()
    render(
      <StrictMode>
        <MonthLabel onDateChange={onDateChange} />
      </StrictMode>,
    )
    act(() => {
      screen.getByText('next').click()
    })
    expect(onDateChange).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('label').textContent).toBe('April 2024')
  })

  it('unsubscribes on unmount', () => {
    let calendarRef:
      { subscribe: (listener: () => void) => () => void; next: () => void } | undefined
    function Capture(): ReactNode {
      const calendar = useCalendar({ dateEngine, features, clock })
      calendarRef = calendar
      return null
    }
    const { unmount } = render(<Capture />)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    unmount()
    act(() => {
      calendarRef?.next()
    })
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
  })
})

describe('controlled state', () => {
  it('integrates with React state through state and onStateChange', () => {
    function Controlled(): ReactNode {
      const [state, setState] = useState({
        date: new Date('2024-06-01T00:00:00Z'),
        view: 'month' as const,
      })
      const calendar = useCalendar({
        dateEngine,
        features,
        state,
        onStateChange: (next) => {
          setState({ date: next.date, view: next.view })
        },
      })
      return (
        <div>
          <span data-testid="label">{calendar.getMonthModel().label}</span>
          <span data-testid="external">{state.date.toISOString()}</span>
          <button onClick={calendar.next}>next</button>
        </div>
      )
    }
    render(<Controlled />)
    act(() => {
      screen.getByText('next').click()
    })
    expect(screen.getByTestId('label').textContent).toBe('July 2024')
    expect(screen.getByTestId('external').textContent).toBe('2024-07-01T00:00:00.000Z')
  })

  it('does not change controlled slices the parent rejects', () => {
    function Rejecting(): ReactNode {
      const calendar = useCalendar({
        dateEngine,
        features,
        state: { date: new Date('2024-06-01T00:00:00Z') },
        onStateChange: () => undefined,
      })
      return (
        <div>
          <span data-testid="label">{calendar.getMonthModel().label}</span>
          <button onClick={calendar.next}>next</button>
        </div>
      )
    }
    render(<Rejecting />)
    act(() => {
      screen.getByText('next').click()
    })
    expect(screen.getByTestId('label').textContent).toBe('June 2024')
  })

  it('supports partially controlled state with selection', () => {
    function Partial(): ReactNode {
      const [selection, setSelection] = useState<Date | null>(null)
      const calendar = useCalendar({
        dateEngine,
        features,
        clock,
        selectionMode: 'single',
        state: { selection },
        onSelectionChange: setSelection,
      })
      const selected = calendar
        .getMonthModel()
        .weeks.flatMap((week) => week.days)
        .filter((day) => day.isSelected)
        .map((day) => day.dayKey)
      return (
        <div>
          <span data-testid="selected">{selected.join(',')}</span>
          <button
            onClick={() => {
              calendar.select(new Date('2024-03-20T00:00:00Z'))
            }}
          >
            select
          </button>
          <button onClick={calendar.next}>next</button>
        </div>
      )
    }
    render(<Partial />)
    act(() => {
      screen.getByText('select').click()
    })
    expect(screen.getByTestId('selected').textContent).toBe('gregory:2024-03-20')
    act(() => {
      screen.getByText('next').click()
    })
    expect(screen.getByTestId('selected').textContent).toBe('')
  })
})

describe('useCalendarState', () => {
  it('re-renders only when the selected slice changes', () => {
    const calendar = createCalendar({ dateEngine, features, clock })
    const viewRenders = vi.fn()
    const dateRenders = vi.fn()
    const selectView = (state: { view: string }) => state.view
    const selectDate = (state: { date: Date }) => state.date.toISOString()
    function ViewOnly(): ReactNode {
      viewRenders()
      return <span>{useCalendarState(calendar, selectView)}</span>
    }
    function DateOnly(): ReactNode {
      dateRenders()
      return <span data-testid="selected-date">{useCalendarState(calendar, selectDate)}</span>
    }
    render(
      <>
        <ViewOnly />
        <DateOnly />
      </>,
    )
    act(() => {
      calendar.next()
    })
    expect(viewRenders).toHaveBeenCalledTimes(1)
    expect(dateRenders).toHaveBeenCalledTimes(2)
    expect(screen.getByTestId('selected-date').textContent).toBe('2024-04-15T00:00:00.000Z')
  })
})
