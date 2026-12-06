## Why

The same action has different names in different tabs, several messages assume knowledge of Aurelia internals, Aurelia 1 users meet tabs that only say "Not supported in this version", and the "No Aurelia application detected" notice gives no next step (`ux-audit-round-7.md` findings 5, 6, 8 and 10). Round 7 asks for a human-friendlier extension with fewer dead ends. This item groups the copy and consistency fixes into one change.

Roadmap feature id: `plain-words` (roadmap "Next: round 7", item 6; architecture §13 R7-6).
Dependencies: `ui-states`, `devtools-panel`, `messaging-tab`, `profiler-tab-ui`, `store-tab`, `router-inspection`, `services-tab`, `elements-sidebar`; item 5 (link names) if it lands first.

## What Changes

- A glossary in `docs/team/design-constraints.md`, followed everywhere: "Select in Components", "Show in <Tab>", "Reveal in Elements", "Open in Sources", "Open in editor", "Log to console", "Loading …" with the `…` character, "Filter <things>" for list filters and "Find <thing>" for tree search.
- Renames: Profiler "Show in Components" -> "Select in Components"; Messaging "Select component" -> "Select in Components"; inspector icon "Show container" -> "Show in Services" (title "Show this component's container in Services (Alt+S)"); DI section button "Open in Services" -> "Show in Services"; "Loading routes..." -> "Loading routes…", "Loading services..." -> "Loading services…"; filter placeholders "Filter" -> "Filter events" (Timeline), "Filter messages" / "Filter subscribers" (Messaging), "Filter services" (Services), "Filter properties" (inspector).
- Clear is Ctrl+L (Cmd+L) in every recording tab: Timeline (as today), Store (Ctrl+K kept as an alias this release), Messaging Messages and Profiler (new).
- Plain messages: Messaging empty states, Store branch label, live-updates fallback, the pane's early-events note.
- Aurelia 1: Profiler and Messaging tabs are marked in the tab bar and their notices point to the Timeline with an "Open Timeline" button.
- "No Aurelia app" notice with three checks and a "Troubleshooting" link.

Out of scope: toolbar order and Refresh consistency (round-8 candidate), tree badges `tc` / `attr`, version label in the panel header.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `ui-states`: ADDED not-found checks; ADDED plain live-updates text.
- `devtools-panel`: ADDED Aurelia 1 tab marking; ADDED one Clear shortcut; ADDED action names.
- `messaging-tab`: ADDED plain empty states and v1 notice.
- `profiler-tab-ui`: ADDED v1 notice.
- `store-tab`: ADDED branch text and Ctrl+L.

## Impact

- `state-notice.ts|html`, `devtools-shell.ts`, `sidebar-app.ts|html`, `tab-bar.ts|html`, `panel-app.ts`, `messaging-tab.ts|html`, `profiler-tab.ts|html`, `store-tab.ts|html`, `router-tab.html`, `services-tab.html`, `timeline-tab.html`, `inspector-view.html`.
- Existing unit and e2e tests that assert the old strings are updated in the same commit.
- Docs: `design-constraints.md` glossary; user guide and every Antora page that quotes a renamed string; `shortcuts.adoc` (Ctrl+L), screenshots that show renamed labels.
- No new dependency, no manifest change.
