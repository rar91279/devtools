# Design

## Context

- Header (`inspector-view.html`): icon buttons Reveal (`< >`), Open in Sources (`{ }`), Open in editor (pencil), Log (`>_`), Show in Services (panel), then `⋯` with Reveal, Scroll into view, Open in Sources, Open in editor, Copy as JSON, Log to console. Text labels only at ≥ 560 px panel inspector width; none in the pane; below 260/400 px only `⋯`.
- Aurelia 1: Sources and Editor `aria-disabled` with "Not supported in Aurelia 1".
- Sections in order: Bindables, Properties, Recent updates, Context, Controller, Custom attributes, Errors, Lifecycle hooks (all hooks, unimplemented greyed, "3/12"), Computed, Reactivity, Dependency injection (Dependencies on v1; injected, Available services, footer Show in Services), Route, Slots, Definition, Template, plugin sections, Evaluate (Run, Log result to console, hint).
- Header line "== $au0 in the Console"; tree rows show "== $auN" on selected/hovered rows.

## Decisions

**D1 Header buttons.** Three buttons with icon and text "Elements", "Sources", "Editor" in both surfaces at any inspector width of 260 px and more (accessible names unchanged: "Reveal in Elements panel", "Open in Sources", "Open in editor"). Below 260 px they move into `⋯` as its first items. `⋯` (`aria-label` and title "More actions") holds "Scroll into view", "Log to console", "Copy as JSON" and, in the panel, "Show in Services". Alt+E, Alt+O, Alt+Shift+O, Alt+L, Alt+S keep working.

**D2 Version rule.** For an Aurelia 1 component, Sources and Editor are not rendered (header and menu). A stale component keeps them `aria-disabled` with the stale header (temporary state).

**D3 Section order and Internals.** Order: Errors (only when there are errors), Bindables, Properties, Custom attributes, Context, Route, Slots, Updates (D7), plugin sections, then a group header "Internals" (`aria-expanded`, collapsed by default, remembered with the shared section expansion state) with the muted subtitle "Controller, lifecycle hooks, computed, reactivity, dependency injection, definition, template", containing those sections in that order; Evaluate last, outside the group. Sections keep their own expansion state inside the group.

**D4 Lifecycle hooks.** List only implemented hooks; the header count is the number implemented ("Lifecycle hooks 3"). With none, the section body says "This component implements no lifecycle hooks.". The per-hook Sources and Editor buttons stay.

**D5 DI.** Title "Dependency injection" on both versions. The "Available services" list and the footer "Show in Services" button go; per-dependency "Show in Services" stays (panel only).

**D6 Console line and Evaluate.** Header line: "In the Console: $au0" (title "Type $au0 in the Console to use this component"). Tree rows show "$au0" (no "=="), as today on selected, hovered and focused rows. Evaluate: one "Run" button; after a result, a link button "Log to console" under it (same `logExpression` path, announces "Logged to the Console"); no hint paragraph.

**D7 Updates.** The section title is "Updates"; it is rendered only on Aurelia 2 while Track updates (today's update-highlight setting) is on. Rows and empty text are unchanged. (The setting's label becomes "Track updates" in `one-name-per-thing`.)

**D8 Polling notice.** The "Changes are checked every 0.5 s …" notice goes; polling itself is unchanged.

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Header | `< >` `{ }` pencil `>_` services-icon `⋯` | "Elements" "Sources" "Editor" `⋯` |
| `⋯` menu | Reveal, Scroll into view, Open in Sources, Open in editor, Copy as JSON, Log to console | Scroll into view, Log to console, Copy as JSON, Show in Services |
| v1 header | dimmed `{ }` and pencil, title "Not supported in Aurelia 1" | no Sources, no Editor |
| Sections | 12-17 headers | state sections, "Updates", "Internals" (collapsed), Evaluate |
| Lifecycle hooks | "Lifecycle hooks 0/11", greyed rows | "Lifecycle hooks 0" + "This component implements no lifecycle hooks." |
| DI on v1 | "Dependencies" | "Dependency injection" |
| DI | Available services list + "Show in Services" footer | per-dependency "Show in Services" only |
| Header line | "== $au0 in the Console" | "In the Console: $au0" |
| Tree hint | "== $au0" | "$au0" |
| Evaluate | "Run", "Log result to console", "For a full object viewer, use the Console: $au0 is this component." | "Run"; after a result "Log to console" |
| Live notice | "Changes are checked every 0.5 s because live updates are not available on this page." | nothing |
| Recent updates | "Recent updates", "Turn on Flash components on update …" + "Turn on" | "Updates", hidden while off |

## Aurelia 1 and 2

D2 and D7 hide what Aurelia 1 cannot do. The rest is framework-independent.

## Risks

- Header width at 260-320 px with three words: checked in e2e at 200, 260 and 320 px; the threshold moves up if it overflows.
- e2e that expand sections now inside Internals: open "Internals" first (helper in the e2e page object).

## Out of scope

Merging Controller into Definition and Computed into Reactivity (round-11 candidate 1).
