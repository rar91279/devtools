## Context

Code read on HEAD `3aed3495`.

- `services-tab.html:117-118`: the Used by `state-notice` is inside `.section-body`, yet QA measured it 16 px right of the header; the other section bodies hold `property-list` or `p.empty`, so the notice's own margin or the body's inset differs.
- `services-tab.ts:267` `countFor` counts names of the origins whose chip is on; a container listed only for framework rows (round 68 `services-used-by` row 5) reads "0 services" under the default App filter.
- `panel-app.css` (after `3aed3495`): the switcher label hides below 899.98 px; `panel-app.ts:376` widens the scope on a selection only while the panel is hidden.
- `e2e/tests/app-switcher-devtools.spec.ts` covers the v2 and v1 `?twoApps` switcher and scoped tabs, but not the pick surviving DevTools' own `<body>` selection on Aurelia 1.

## Verify first

1. Measure the Used by notice's left edge against its section header in the unit DOM (computed `margin-left` and `padding-left` of `state-notice` inside `.section-body` versus a `p.empty`), and name the rule that adds the 16 px before changing CSS.
3. Check by reading `panel-app.ts` that the picker and in-panel links still widen the scope while the panel is shown (they must not depend on `onElementPicked`); if they do not, report it as a defect instead of writing the spec text in D3.
2. Check that `ownNames.framework` is the right test for "framework only" (a container with only framework names and Framework off), and that a filter text or the Framework chip on keeps the plain count.

## Decisions

**D1 Notice placement.** Fix the one rule found in Verify first 1 in the shared section styles (it applies to every `state-notice` inside a `.section-body`), no per-tab override. Spacing tokens only.

**D2 Framework only.** In `treeItems`, when the count is 0, the filter text is empty, the Framework chip is off and `ownNames.framework.length > 0`, the badge text and word are "framework only". Otherwise "<n> services" as today. No title (badges carry none); the guide explains it.

**D3 Specs follow the fix.** Narrow switcher at 900 px; "Selection from elsewhere widens the scope" applies to the picker, links and the Elements panel while the Aurelia panel is hidden; a DevTools selection while it is shown keeps the scope.

**D4 e2e.** In `app-switcher-devtools.spec.ts`, Aurelia 1 with `?twoApps`: pick `second-app`, wait 2 s, open Messaging; Subscribers shows only "App 2". Written, not run.

**D5 Screenshots.** Two shots in `e2e/docs/screenshots.spec.ts`: `app-switcher.png` (v2 `?twoApps`, menu open) and `warning-badge.png` (v2, Timeline recording with Warnings, "Warn twice", Components with the badge); referenced from the Antora pages that describe them. QA runs it once.

## Results

- Verify first 1: `.notice` has `padding: var(--space-5) var(--space-4)` for page-level notices; inside `.section-body` (12 px inset) its own 12 px put the text at disclosure + 16 px instead of + 12 px (`.empty.small` uses 8 px). Fix: one shared rule `.section-body > state-notice > .notice { padding: var(--space-3); }` in `sections.css`; it also aligns the Services containers, registrations and state notices and the Router and Messaging body notices. The inspector places its notices directly in `.section`, so it is unchanged.
- Verify first 3: the picker (`onComponentPicked` → `selectPicked` → `selectComponent`) and every in-panel link (`selectComponent`) call `widenScopeFor` whatever the panel visibility; only `onElementPicked` (the Elements selection) checks `!this.visible`. D3 holds; the specs now say 900 px and the selection rule.
- Verify first 2: `ownNames.framework` is the right test. "framework only" needs count 0, an empty applied query and the Framework chip off, so app names are absent; a filter text or Framework on keeps "<n> services" (unit test "Framework only").
- D4 and D5 are written, not run (QA).
