---
'@day-kit/svelte': minor
---

Add `@day-kit/svelte`: Svelte 5 bindings with `createSvelteCalendar(options)` (a plain object or a getter) and
`fromCalendar(calendar, selector)`. Every method call on the returned calendar is reactive through
`createSubscriber`, so templates and `$derived` values update when the state or the options change.
