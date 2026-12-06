# Design

## Context

`ComponentsTab.selectComponent(id)` returns `false` when `this.parents` (built from the last snapshot) has no `id`. After a navigation the tree is re-read on the next push or poll, so for about 200-300 ms a link from the Timeline, Router, Profiler or Messaging tab to a component of the new route is refused; `TimelineTab.goToComponent` and the other callers ignore the result. `parseProfileFile` (`src/panel/profile-file.ts`) checks `format`, `version`, `profile.version === 3` and that `activities` and `otherRequests` are arrays. `settings-page.ts` calls `findJetBrainsIdes` (11 ports) every time the Editor group is shown with the JetBrains preset.

## Decisions

**D1 Pending selection for unknown ids.** `selectComponent(id)` with an id not in `this.parents` sets `this.pendingSelection = id`, switches nothing else, calls `refresh()` once and returns `true`. `applySnapshot` already consumes `pendingSelection`; when the fresh snapshot still lacks the id, the tab announces "This component is no longer on the page." (the existing `GONE_TITLE` words) and keeps the current selection. A second pending id replaces the first. The shell contract changes from "false when gone" to "true when accepted"; callers keep ignoring it.

**D2 Deep profile check.** `isActivity(a)`: `start`, `end`, `index` finite numbers, `trigger.kind` one of `navigation|event|activation|updates`, `trigger.text` string, `spans` array of `isSpan`. `isSpan(s)`: `kind` string, `start`/`end` finite numbers, `children` absent or an array of spans (checked to depth 64, deeper is refused). `otherRequests` items: `url` string, `start`/`end` numbers. Any failure: `NOT_A_PROFILE`. Unknown span kinds stay allowed (rendered as "Other", R13-6).

**D3 Flaky e2e.** The Ranked step asserts that an option whose `aria-label` starts with `counter` exists in "Ranked components"; the ranking order stays covered by the unit "Order" scenario.

**D4 No scan on open.** `EditorPrefs` gains optional `product` (string), written with `port` when the user picks an IDE. Opening Settings with the JetBrains preset stored shows one option "<product> (port <p>)" (or "Port <p>" without a stored product) and the "Search again" button, and sends no request. The scan runs when the user switches the preset to JetBrains and on "Search again". Open in editor's own `/api/about` probe (round 13) is unchanged.

## Copy

- Gone after retry (live region): "This component is no longer on the page."
- Stored IDE option: "WebStorm (port 63342)"; without product: "Port 63342".
- No other new words.

## Risks

A component that appears more than one snapshot later (slow route load) is still not selected: one retry only, by design, to avoid a hidden wait.
