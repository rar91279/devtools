## Why

Round 81, consistency rules 1.1 (empty sections), 1.2 (counts in words) and the row part of 1.3 (section counts match what is shown) from `docs/team/tab-review-2026-12-21.md`, authorized by the user 2026-12-21, plus the noise-pass results for the same places (`docs/team/backlog.md` "Round 81", N1, N2, N3).

## What Changes

Rule 1.1, the Inspector Dependency injection pattern everywhere: a section with nothing in it shows only its closed header with "none" in the count slot and no body; otherwise the count.
- Services Used by: count slot; "none" closed with the title "No component injects it. Service-to-service injection is not tracked." (also finding 2.8).
- Resources Used in: the shared `.section` with a count and "none" (3.19).
- Inspector Updates: "off" while Track updates is off, else the recent count (3.12).
- Inspector reactivity "Goes to": hidden when empty (3.13).
- Overview: "No router, no store" removed; "This page" rendered only when it has an item (3.1).
- Store Action payload: `type` left out when it equals the row label; the section hidden when nothing is left (3.51).

Rule 1.2, counts in words, no `×N` and no "(N)" on rows (group headings keep "(N)"):
- Profiler: "user-card updates (2)" -> "user-card: 2 updates"; binding line "2×" -> "2 times"; activity summary "user-card ×2" -> "user-card (2 times)".
- Memory "Most used: user-card ×3" and leak lines "leaky-panel ×1" -> "user-card (3 instances)"; a count of 1 shows the name only (N2, 3.43).
- Inspector DI narrow width: the "×2" form goes; below 320 px the shadow count is hidden and stays in the row title (N1).
- Store pin chip: the unpin glyph is an icon with `aria-hidden`, so the chip reads "Pinned count" (its button keeps "Unpin count").
- Update outlines on the page keep `×N`: they are canvas labels with no room for words, not panel rows.

Rule 1.3, rows: the Inspector/Elements Repeat context count is the number of rows shown (3.11). The status bar counts of 1.3 are in `ux-status-and-actions`.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `devtools-panel`: empty sections and row counts rules.
- `services-tab`, `resources-tab`, `component-inspector`, `overview-tab`, `store-tab`, `profiler-tab-ui`, `memory-tab`, `leak-check`: the requirements named in tasks 2.1 change to match.

## Impact

Panel and shared components only: `services-tab.*`, `resources-tab.*`, `inspector-view.*`, `overview-tab.*`, `store-tab.*`, `src/shared/profile.ts` (`rowName`), `profiler-tab.ts`, `memory-tab.ts`, `leak-check.*`, shared styles; their unit specs; e2e selectors and texts that read the old words (developer updates them, QA runs them); `docs/user-guide.md` and Antora pages that quote the old texts. 0 hook bytes. Aurelia 1 and 2 alike.
