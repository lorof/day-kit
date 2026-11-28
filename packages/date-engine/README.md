# @day-kit/date-engine

Internal date-engine contracts and the Temporal-backed implementation used by
[`@day-kit/core`](https://github.com/lorof/day-kit/tree/main/packages/core#readme). It is installed as a dependency of core.

Do not depend on it directly: import engines from `@day-kit/core/temporal` or
`@day-kit/core/temporal-gregorian`. Its API may change in any release. See
[docs/date-engine.md](https://github.com/lorof/day-kit/blob/main/docs/date-engine.md) for the design.

MIT
