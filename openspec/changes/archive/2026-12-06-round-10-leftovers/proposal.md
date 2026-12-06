## Why

The round 10 QA pass left defects that break round 10's own rules (`architecture.md` §16): on Aurelia 1 "Clear counts" and the Track updates setting are shown disabled although they can never work there; "Open in Sources" and "Open in editor" look different in Services (icons), Router (one icon, one text button), the Profiler and the inspector; Services says "Created" in the header but "instantiated" in names, titles and announcements; the Timeline Event section shows the layer id (`event-bus`) and a raw subscriber field; the `.*` regex toggle, the refresh icon and the Timeline's new-rows count have no visible words; below 480 px the Timeline and Profiler toolbars drop the words Record, Stop and Clear; the row "More actions" menu cannot be opened and left by keyboard alone; the Profiler's Aurelia 1 notice still says "event bus messages" and "Open Timeline"; the round 10 items have no status line in `roadmap.md`.

Roadmap feature id: `round-10-leftovers` (roadmap "Next: round 11", ITEM 0; architecture §17 R11-0).
Dependencies: none. It goes first so items 3 and 4 build on the same words.

## What Changes

- Aurelia 1: "Clear counts" and the Settings row "Track updates" are not rendered; Alt+U announces "Track updates needs Aurelia 2".
- One look for source links: text buttons "Open in Sources" then "Open in editor" in Services, Router (routes and fallback), Profiler, Timeline and the inspector's Errors; the inspector header and stack frames keep "Sources" and "Editor".
- Services: "created" / "not created yet" in option names, marker titles, the detail and announcements.
- Timeline Event section: "Type" with the row type word and "Subscribers" with the count.
- Words for icon controls: "Regex", "Refresh", "Show <n> new".
- Timeline and Profiler toolbars keep their words at every width and wrap.
- Keyboard for the row "More actions" menu.
- Profiler Aurelia 1 notice copy.
- Round 10 status lines in `roadmap.md` (done while planning).

Out of scope: new features, the round-11 candidates list of round 10.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-update-highlighting`: MODIFIED "Clear counts in place", "Alt+U toggles Track updates".
- `devtools-settings`: ADDED "Track updates only on Aurelia 2".
- `services-tab`: ADDED "Created wording".
- `timeline-tab-ui`: MODIFIED "Narrow layout"; ADDED "Event section words".
- `profiler-tab-ui`: MODIFIED "Aurelia 1 Profiler notice"; ADDED "Profiler toolbar words at every width".
- `ui-states`: ADDED "One look for source links", "Words for icon controls".
- `property-watch-and-break`: ADDED "Row actions menu by keyboard".

## Impact

- `src/panel/tabs/components-tab.*`, `services-tab.*`, `router-tab.html`, `timeline-tab.*`, `profiler-tab.*`, `messaging-tab.html`, `store-tab.html`, `src/sidebar/components/settings-page.*`, `refresh-button.html`, `property-list.*`, `inspector-view.html`, `src/sidebar/sidebar-app.css`, the Alt+U handler in the shell.
- Tests: the touched tab and component unit specs; e2e `aurelia1-devtools.spec.ts`, `services.spec.ts`, `timeline.spec.ts`, `property-watch-devtools.spec.ts`.
- No new dependency, permission or hook method.
