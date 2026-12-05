# Design

## Context

Strings live in templates and a few constants (`NOT_DETECTED`, `LIVE_UPDATES_UNAVAILABLE`, `BRANCH_TEXT`, `NAV_ERRORS`, messaging `lines.push(...)`). The tab list `PANEL_TABS` is not filtered by version; Profiler and Messaging render a notice on Aurelia 1.

## Decisions

**D1 Glossary** (new section "Words" in `docs/team/design-constraints.md`; the Architect's drift checklist gains "new UI copy follows the glossary"):

| Use | Not |
|---|---|
| Select in Components | Show in Components, Select component |
| Show in <Tab> (Services, Router, Timeline) | Open in Services, Show container |
| Reveal in Elements, Open in Sources, Open in editor, Log to console | variants |
| Loading … (`…` U+2026) | `...` |
| Filter <things> (list filter), Find <thing> (tree search) | bare "Filter" |
| Clear: Ctrl+L / Cmd+L | Ctrl+K |

**D2 Renames** as listed in the proposal. Titles keep their shortcut suffixes. `aria-label`s follow the visible text.

**D3 Clear shortcut.** A shared helper `isClearShortcut(event)` (`(ctrlKey || metaKey) && key.toLowerCase() === 'l'`, not in a text field) used by Timeline, Store, Messaging (Messages view) and Profiler while the tab is active. The Store also accepts Ctrl+K this release; its title says "Clear action log (Ctrl+L)". Ctrl+L in a text field keeps the browser default.

**D4 Plain messages** (exact copy):
- Messaging, no event aggregator: "No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator."
- Messaging, no channels: "No channels yet. They appear when the app subscribes to a message."
- Messaging, no signals: "No signals yet. They appear after the first binding that uses & signal."
- Store branch: "Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path."
- Live updates fallback: "Changes are checked every 0.5 s because live updates are not available on this page."
- Pane early events: "1 event happened before DevTools opened." / "<n> events happened before DevTools opened." and with drops "<n> events happened before DevTools opened; <d> older ones were not kept."

**D5 Aurelia 1 tabs.** `tab-bar` gets an optional `note` per tab; on Aurelia 1, Profiler and Messaging get `note = 'needs Aurelia 2'`, shown as a muted suffix and in the title: "Profiler: needs Aurelia 2. This page runs Aurelia 1." / "Messaging: needs Aurelia 2. This page runs Aurelia 1." Tabs stay reachable. Notices:
- Profiler: heading "The Profiler needs Aurelia 2", text "This page runs Aurelia 1. The Timeline shows its navigations, event bus messages and errors.", button "Open Timeline".
- Messaging: heading "Messaging needs Aurelia 2", text "Aurelia 1 event aggregator messages appear in the Timeline's Event bus layer.", button "Open Timeline".
"Open Timeline" switches to the Timeline tab and focuses it.

**D6 Not found.** `not-found` heading "No Aurelia app on this page yet", text "It is picked up automatically when it starts.", then a list: "App in an iframe? Choose the frame in the Aurelia panel." (pane only shows this when the page has iframes, per the existing frame discovery; the panel shows it always), "Production build? Some builds remove what DevTools needs to find the app.", "Opened the page before installing the extension? Reload the page.", and a link "Troubleshooting" (user guide `#troubleshooting`). `not-found-reload`, `disabled` and `invalidated` keep their texts.

## Data flow

UI only; no hook or debug-host change.

## Contracts (architecture §4)

None. `tab-bar` bindable `note` per tab entry (UI type only).

## Aurelia 1 vs 2

D5 is Aurelia 1 only; everything else applies to both.

## Performance

None.

## Risks

- Many tests and docs quote old strings: grep every renamed string in `tests/`, `e2e/`, `docs/` and `openspec/specs/` in the same commit group.
- Ctrl+L in DevTools pages is free (DevTools Console uses it inside the Console only).

## Out of scope

Toolbar order and Refresh button consistency, tree badges, the panel header version label, Services detail section headers as toggles.
