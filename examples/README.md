# Examples

Small, independent apps, one use case each. Every example is a Vite app with its own `package.json`,
type-checked, linted, built and tested in CI, and deployed next to the playground.

| Example                                             | What it shows                                                                                                                                            | Live                                                                 |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| [Date picker](date-picker/)                         | A classic single-date picker: one month, previous/next, click to select.                                                                                 | [open](https://lorof.github.io/day-kit/examples/date-picker/)        |
| [Range picker](range-picker/)                       | Two months side by side, range selection with bounds, disabled weekends and a hover preview.                                                             | [open](https://lorof.github.io/day-kit/examples/range-picker/)       |
| [Month and year picker](month-year-picker/)         | Pick a month, or jump through a page of years first.                                                                                                     | [open](https://lorof.github.io/day-kit/examples/month-year-picker/)  |
| [Infinite months](infinite-months/)                 | A virtualized, infinitely scrolling month list (TanStack Virtual) for booking-style range selection.                                                     | [open](https://lorof.github.io/day-kit/examples/infinite-months/)    |
| [International calendar](international/)            | Hebrew, Islamic, Persian, Japanese or Gregorian, with the matching locale and RTL.                                                                       | [open](https://lorof.github.io/day-kit/examples/international/)      |
| [Week scheduler](scheduler/)                        | Events in a week time grid with layout; clicks create and move events. No drag and drop.                                                                 | [open](https://lorof.github.io/day-kit/examples/scheduler/)          |
| [Week scheduler with drag and drop](scheduler-dnd/) | Move and resize events with dnd-kit, driven by interaction sessions with a live snapped preview.                                                         | [open](https://lorof.github.io/day-kit/examples/scheduler-dnd/)      |
| [Virtual agenda](virtual-agenda/)                   | 10,000 events in a virtualized agenda list (TanStack Virtual): normalized and sorted by the library, rendered only where visible.                        | [open](https://lorof.github.io/day-kit/examples/virtual-agenda/)     |
| [Gantt chart](gantt/)                               | A Gantt chart with @day-kit/gantt: phases that collapse, dependency arrows, the critical path, and successors pushed later as you drag (no DnD library). | [open](https://lorof.github.io/day-kit/examples/gantt/)              |
| [Resource schedule](resource-schedule/)             | Rooms by the hour: a timeline on the hour scale with several bookings per row in non-overlapping lanes, and a "now" line.                                | [open](https://lorof.github.io/day-kit/examples/resource-schedule/)  |
| [Controlled state](controlled/)                     | The app owns date and view in React state; the calendar proposes every change.                                                                           | [open](https://lorof.github.io/day-kit/examples/controlled/)         |
| [Custom view](custom-view/)                         | A three-day agenda view written with defineFeature, next to the built-in month view.                                                                     | [open](https://lorof.github.io/day-kit/examples/custom-view/)        |
| [Vanilla (no framework)](vanilla/)                  | Core only: a range picker rendered with plain DOM and calendar.subscribe.                                                                                | [open](https://lorof.github.io/day-kit/examples/vanilla/)            |
| [Date picker (Vue)](vue-date-picker/)               | The classic date picker in Vue: a single-file component with useCalendar.                                                                                | [open](https://lorof.github.io/day-kit/examples/vue-date-picker/)    |
| [Month with events (Vue)](vue-month-events/)        | A month that fills the window in Vue: as many events per day as fit the cell, the rest under "+N more" (useRowLaneLimit, no pixel constants).            | [open](https://lorof.github.io/day-kit/examples/vue-month-events/)   |
| [Date picker (Svelte)](svelte-date-picker/)         | The classic date picker in Svelte 5: a component with createSvelteCalendar and runes.                                                                    | [open](https://lorof.github.io/day-kit/examples/svelte-date-picker/) |

Run one locally from the repository root:

```sh
pnpm install
pnpm --filter @day-kit/example-date-picker dev
```

The examples depend on the workspace packages (`workspace:*`). To copy one into your own project, replace
those versions with the published ones (`npm install @day-kit/core @day-kit/react`) and drop the
`extends` line from its `tsconfig.json`.

Parts of these files are shown in the README and the docs; `pnpm docs:sync` copies them, and a test fails
when the docs drift.
