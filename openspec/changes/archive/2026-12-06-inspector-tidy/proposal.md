## Why

The inspector is the screen users spend the most time on, and after rounds 7-9 it asks the most questions. The header shows five look-alike icons plus a `⋯` menu that repeats four of them, with words only above 1000 px (`ux-heuristics-round-10.md` H2, `ux-walkthrough-round-10.md` W6). Aurelia 1 shows Sources and Editor dimmed forever (W17). Up to 17 sections compete with the state the user came for; "Controller 24" and "Lifecycle hooks 0/11" cannot be read; `$au0` appears three times; three routes lead to Services; Evaluate has two buttons and a hint (W9, H7, H8, H14). A polling notice explains an implementation detail nobody can act on (H9). "Recent updates" shows a "Turn on" teaser on every component (H3).

Roadmap feature id: `inspector-tidy` (roadmap "Next: round 10", item 5; architecture §16 R10-5).
Dependencies: `visible-row-actions` (both edit `inspector-view.html` and the property list it hosts).

## What Changes

- Header: "Elements", "Sources", "Editor" as text buttons in both surfaces (into `⋯` below 260 px); `⋯` "More actions" holds only "Scroll into view", "Log to console", "Copy as JSON" and, in the panel, "Show in Services". Aurelia 1 hides Sources and Editor.
- Sections: Errors first (when present), state sections, "Updates", then a collapsed "Internals" group (Controller, Lifecycle hooks, Computed, Reactivity, Dependency injection, Definition, Template), then Evaluate.
- Lifecycle hooks lists only implemented hooks; the DI "Available services" list and its footer button go; the DI title is always "Dependency injection".
- Console line "In the Console: $au0"; tree hint "$au0".
- Evaluate: one "Run" button; "Log to console" link after a result; hint removed.
- The polling notice goes.
- "Recent updates" becomes "Updates", hidden while Track updates is off and on Aurelia 1.

Out of scope: merging sections (round-11 candidate 1), new sections, hook changes.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: REMOVED "Inspector sections", "Compact header actions", "Header text labels in a wide panel", "Copy as JSON in the menu only", "Recent updates section", "Recent updates section states", "Log result to console in Evaluate"; ADDED replacements.
- `component-source-navigation`: REMOVED "Narrow layout menu", "Aurelia 1 availability"; ADDED Aurelia 1 hides unsupported actions.
- `ui-states`: REMOVED "Plain live-updates fallback text".
- `console-references`: REMOVED "Console reference hints"; ADDED "Console line".
- `services-tab`: REMOVED "Inspector DI rows".

## Impact

- `src/sidebar/components/inspector-view.ts|html`, `src/panel/tabs/components-tab.html` (tree hint), `src/sidebar/sidebar-app.css`.
- Tests: `inspector-view`, `components-tab`, `sidebar-app` units; e2e `inspector-devtools.spec.ts`, `panel-components.spec.ts`, `console*.spec.ts`, `services*.spec.ts`, v1 specs.
- Docs: user guide Inspector, Antora components page and screenshots.
- No new dependency, permission or hook method.
