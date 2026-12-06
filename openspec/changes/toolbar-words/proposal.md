## Why

Toolbars make first-time users decode symbols and guess states: Record keeps saying "Record" while it records (W5); Clear and Pause are a bare `⊘` and `⏸` in three tabs but labelled in two (H5); Timeline layer chips do not show on or off and use other names than the rows ("Event bus" vs `BUS`), show layers Aurelia 1 never records, and need a hover for `0/500` (W7); the Store has a one-click, one-key "Reset" that throws away the app's state (W3), an inverted "Hide matching" toggle, an unexplained `*` and an empty text that contradicts the `@init` row (W11); Messaging's "Framework" chip does not show its state (W16); short chip labels (`Fw`, `Res`) are not words (H13). The Profiler offers Clear and a view switch before there is anything (W13).

Roadmap feature id: `toolbar-words` (roadmap "Next: round 10", item 3; architecture §16 R10-3).
Dependencies: `quiet-shell` (Settings buffer field and its "Change limit" target).

## What Changes

- Record shows "Stop" while recording (Timeline, Profiler); every Clear shows the word "Clear"; Messaging has a "Pause" / "Resume" text toggle.
- Timeline chips show a check mark when on and match the row names; Event bus becomes Messages (`MSG`); Aurelia 1 shows only the chips it records; the `0/500` count goes and a notice shows only after drops; a row whose handler threw reads "<event>: handler threw".
- Profiler: the view switch shows only with a profile; Clear is disabled without one.
- Store: Reset and Shift+R removed; Hide matching removed; the picker shows only with two or more stores; "current" replaces `*`; Show in Timeline is hidden on `@init`; new empty text.
- Messaging: the Framework chips become one checkbox "Include Aurelia's own messages", off by default.
- Short chip labels removed; chip rows wrap.
- Aurelia 1 and 2.

Out of scope: new filters, Store confirmation dialogs, changes to what the hook records.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-tab-ui`: REMOVED "Timeline controls", "Aurelia 1 partial support", "Buffer setting and dropped banner", "Dropped banner"; ADDED replacements.
- `profiler-tab-ui`: REMOVED "Profiler toolbar", "Clear"; ADDED "Profiler toolbar with words".
- `store-tab`: REMOVED "Reset", "Filter actions", "Store picker", "Current-state marker", "Empty states"; ADDED replacements.
- `messaging-tab`: REMOVED "Framework channels chip"; ADDED checkbox and Pause/Resume.
- `ui-states`: REMOVED "One toolbar order"; ADDED "Toolbar order and words".

## Impact

- `src/panel/tabs/timeline-tab.*`, `profiler-tab.*`, `store-tab.*`, `messaging-tab.*`, `router-tab.html` (Clear history text), `services-tab.html` (chip labels), `src/sidebar/sidebar-app.css`, `src/shared/shortcuts.ts` and `shortcuts.adoc` (Shift+R row removed).
- Tests: the five tab unit specs, shortcuts sync; e2e `timeline*.spec.ts`, `store-devtools.spec.ts`, `messaging*.spec.ts`, `profiler*.spec.ts`.
- No new dependency, permission or hook method; `storeReset` stays in the hook.
