// Svelte SSR with the installed adapter: the component is compiled here, as a consumer's build would.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compile } from 'svelte/compiler'
import { render } from 'svelte/server'

const source = `<script>
  import { monthViewFeature } from '@day-kit/core'
  import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
  import { createSvelteCalendar } from '@day-kit/svelte'

  const calendar = createSvelteCalendar({
    dateEngine: createGregorianDateEngine(),
    features: [monthViewFeature],
    clock: { now: () => new Date('2026-06-15T12:00:00Z') },
  })
</script>

<h1>{calendar.getMonthModel().label}</h1>`

const { js } = compile(source, { generate: 'server', filename: 'Month.svelte' })
const out = join(dirname(fileURLToPath(import.meta.url)), '.svelte', 'month.js')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, js.code)
const { default: Month } = await import(pathToFileURL(out).href)
const { body } = render(Month)
assert.match(body, /<h1>June 2026<\/h1>/)
console.log('ssr-svelte: ok')
