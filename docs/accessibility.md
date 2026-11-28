# Accessibility responsibilities

> Status: **implemented** (the model data below exists). The library is headless: it renders nothing, so it
> cannot be accessible or inaccessible on its own. This page lists what the models give you and what you
> must build.

## What the library provides

- **Accessible names.** `DayCell.fullLabel` is a full localized date ("Friday, March 15, 2024") in the
  configured calendar, locale and zone. Month, week and year models carry localized `label`s, and weekday
  headers carry `shortLabel` and `longLabel`.
- **State for ARIA attributes.** Cells expose `isToday`, `isSelected`, `isDisabled`, `isOutsideMonth`,
  `isRangeStart`, `isRangeEnd`, `isInRange` and `isRangePreview`.
- **Writing direction.** `calendar.getLocalization().direction` is `'rtl'` for Hebrew, Arabic, Persian and
  other RTL locales.
- **Stable identities.** `id` (rendered cell) and `dayKey` (civil day) are stable across renders and
  navigation, which helps with focus management and roving tab index.
- **Navigation primitives.** `goToDate`, `next`, `previous`, `canNavigateNext`, `canNavigatePrevious` and
  the `minDate`/`maxDate` bounds, all with calendar arithmetic. Arrow-key movement maps to `goToDate` with
  a date one day or one week away.
- **Headless interactions.** Moving, resizing and creating events are plain method calls, so a keyboard
  alternative to drag and drop (for example "move one slot later") uses the same rules as the pointer.

## What you build

- Roles and structure: for example the ARIA grid pattern for a date picker, or a list for an agenda.
- Keyboard interaction and focus management, including keeping focus when the visible month changes.
- Live announcements, for example the new month after navigation.
- Visible focus, contrast and reduced motion.
- Keyboard alternatives for drag and drop.

The playground does not demonstrate accessibility patterns. That is a deliberate decision: the playground
shows the engine, and accessible markup belongs to your component library.
