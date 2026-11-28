import { afterAll, describe, expect, it } from 'vitest'
import { calendar, render, unsubscribe } from '../src/core-quick-start'

afterAll(unsubscribe)

describe('core quick start example', () => {
  it('renders a German month grid starting on Monday and selects a range', () => {
    calendar.goToDate(new Date('2024-03-15T12:00:00Z'))
    expect(calendar.getMonthModel().label).toBe('März 2024')
    expect(calendar.getMonthModel().weekdays[0]?.weekday).toBe(1)

    calendar.select(new Date('2024-03-11T12:00:00Z'))
    calendar.select(new Date('2024-03-13T12:00:00Z'))
    expect(
      render()
        .flat()
        .filter((label) => label.startsWith('[')),
    ).toEqual(['[11]', '[12]', '[13]'])
    expect(calendar.getSelection()).toEqual({
      start: new Date('2024-03-10T23:00:00Z'), // midnight in Berlin (CET)
      end: new Date('2024-03-12T23:00:00Z'),
    })
  })
})
