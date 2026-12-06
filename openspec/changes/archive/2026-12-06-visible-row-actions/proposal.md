## Why

The inspector's main promise, changing state, is hidden: a value is edited only by double-click, with a tooltip that repeats the value, and each row's Watch (eye), Break (tag), Copy and Log icons appear only on hover (`ux-heuristics-round-10.md` H1). Elsewhere real actions need gestures nobody sees: Shift+click on a stack frame opens the editor, and a route path reaches Navigate only by double-click or Shift+Enter (H6).

Roadmap feature id: `visible-row-actions` (roadmap "Next: round 10", item 4; architecture §16 R10-4).
Dependencies: `toolbar-words` (same tabs' details; no code overlap required).

## What Changes

- A single click on an editable value starts editing; the value's title is "Click to edit"; double-click and Enter keep working.
- Each property row shows at most Copy and "More actions" (`⋯`); the menu holds "Edit value", "Log to console", "Log changes to console" and "Pause when it changes". The Watch, Break and Log icons go. Active rows show text badges "logs changes" / "pauses on change". The focused row always shows its buttons. W and B keys stay.
- Stack frames show the Sources link and an "Editor" button.
- The Router route detail gets "Use in Navigate"; Shift+Enter in the route tree goes.
- Aurelia 1 and 2 (Watch and Break availability per row is unchanged).

Out of scope: other trees' double-click meanings (round-11 candidate 5), new row actions, deep editing.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `property-watch-and-break`: REMOVED the toggle icons, badge and accessibility requirements; ADDED row menu, text badges and accessibility.
- `component-live-state`: ADDED single click to edit.
- `timeline-tab-ui`: REMOVED "Stack frames are links"; ADDED frames with Sources and Editor buttons (shared `<stack-trace>`, so Store "Dispatched from" and Messaging "Published from" follow).
- `panel-router-tab`: ADDED "Use in Navigate".

## Impact

- `src/sidebar/components/property-list.ts|html`, `stack-trace.ts|html`, `src/panel/tabs/router-tab.ts|html`, `src/sidebar/sidebar-app.css`.
- Tests: `property-list`, `stack-trace`, `router-tab` units; e2e `inspector-devtools.spec.ts` (edit, watch), `timeline*.spec.ts` (frames), `router*.spec.ts`.
- No new dependency, permission or hook method.
