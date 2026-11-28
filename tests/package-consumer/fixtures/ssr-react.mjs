// React SSR with the installed adapter (no JSX: plain createElement).
import assert from 'node:assert/strict'
import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature]
function Month() {
  const calendar = useCalendar({
    dateEngine,
    features,
    clock: { now: () => new Date('2026-06-15T12:00:00Z') },
  })
  return createElement('h1', null, calendar.getMonthModel().label)
}
const html = renderToString(createElement(Month))
assert.equal(html, '<h1>June 2026</h1>')
console.log('ssr-react: ok', html)
