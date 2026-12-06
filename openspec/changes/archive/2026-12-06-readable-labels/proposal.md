## Why

A few small words still cost new users a hover or a guess: tree badges read `tc` and `attr`; the panel header says "Aurelia" before the version is known; the inspector header is five look-alike icons with Copy as JSON among the navigation actions; and the Store still accepts Ctrl+K, which round 7 kept for one release only (`backlog.md` round-8 candidates 5, 11, 12 and 13; `ux-audit-round-7.md` findings 6, 7 and 8).

Roadmap feature id: `readable-labels` (roadmap "Next: round 9", item 6; architecture §15 R9-6).
Dependencies: round 7 `plain-words` (glossary, Clear shortcut), `lifecycle-hook-navigation` (header Open in editor icon, menu shortcuts); round 8 `toolbar-consistency` and its screenshot pass. Last in round 9 because it changes most screenshots.

## What Changes

- Tree badges in words: `tc` -> "template", `attr` -> "attribute", `#shadow` -> "shadow", each with an explaining title.
- The panel header shows "Aurelia 1" / "Aurelia 2" only when the version is known, nothing before.
- When the panel's inspector is at least 560 px wide, the Reveal, Sources and Editor header icons show the labels "Elements", "Sources", "Editor"; Copy as JSON moves into the `⋯` menu.
- The Store's Ctrl+K alias and its shortcuts-list row are removed; Ctrl+L stays.
- Screenshot pass for the Antora pages.
- Aurelia 1 and 2.

Out of scope: a badge legend, labels in the Elements pane, new shortcuts.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-tree-ui`: ADDED badge words and titles.
- `devtools-panel`: ADDED version label rule; MODIFIED "One Clear shortcut" (Ctrl+K removed).
- `component-inspector`: ADDED header text labels and Copy as JSON in the menu.

## Impact

- `components-tab.ts` (`BADGE_WORDS`), `devtools-shell.ts` (`versionLabel` empty when unknown; the detection announcement keeps its own text), `panel-app.html` / `sidebar-app.html` (`if.bind` on the label), `inspector-view.html|ts`, `sidebar-app.css` (container query), `store-tab.ts` (Ctrl+K removed), `src/shared/shortcuts.ts` and `docs/antora/.../shortcuts.adoc` (row removed; the sync test keeps them equal).
- Tests: `components-tab`, `devtools-shell`, `inspector-view`, `store-tab`, shortcuts sync unit specs; e2e `panel-components.spec.ts`, `inspector-devtools.spec.ts`, `store-devtools.spec.ts`; screenshots via `e2e/docs/playwright.config.ts`.
- No new dependency, no manifest change.
