// Vue SSR with the installed adapter (no SFC: a render function).
import assert from 'node:assert/strict'
import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/vue'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature]
const Month = defineComponent(() => {
  const calendar = useCalendar({
    dateEngine,
    features,
    clock: { now: () => new Date('2026-06-15T12:00:00Z') },
  })
  return () => h('h1', calendar.getMonthModel().label)
})
const html = await renderToString(createSSRApp(Month))
assert.equal(html, '<h1>June 2026</h1>')
console.log('ssr-vue: ok', html)
