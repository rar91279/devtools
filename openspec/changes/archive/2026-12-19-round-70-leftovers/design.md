## Context

Code read on HEAD `5ebb25cf`.

- `split-pane.ts` `startSize` clamps `ratio * size`; before the ResizeObserver's first callback `width` and `size` are 0, so `clamp(0)` gives `minNow` = `minStart` (160 for the Profiler, `profiler-tab.html:104`); the CSS container query already stacks, so the list is 160 px high, then the first measure gives `stackedStart` 60.
- `services-tab.ts:488` `keyKindOnly` is `registrationFacts.length === 1 && !this.registeredIn`. `selectService` sets `registeredIn = null` and then loads it, so a name in several containers hides the section, then shows it. `holdersOf(selected)` (`:329`) is known synchronously and is non-null exactly when `loadRegisteredIn` fills the list (the selected container's own row is always in it).

## Verify first

1. Confirm the jump in a unit fixture: a Profiler-like split (`min-start` 160, `stacked-start` 60) before any `resize()` call has `--split-start: 160px`.
2. Confirm `loadRegisteredIn` leaves `registeredIn` non-empty whenever `holdersOf(selected)` is non-null (the selected container returns `selected` itself); if a path can end with an empty list, keep the section shown anyway (an empty "Registered in" group is not rendered, the section then shows the key kind, which is acceptable).

## Decisions

**D1 Split start before measure.** In `startSize`, while `width` is 0 return `stackedStart` in px when set, else `minStart`. One line; no other split changes (every other split has no `stackedStart` and keeps `minStart`, its value today).

**D2 Key kind only.** `keyKindOnly` reads `!this.holdersOf(selected)` instead of `!this.registeredIn`. No loading flag.

## Byte budget

0 hook bytes; panel code only.
