## Why

React DevTools users cannot open a shared profile unless a React app is connected (react #23201). Our panel hides every tab, Load included, while no Aurelia app is detected, so a teammate's saved profile needs an Aurelia page open first. Critique complaint 11, proposal P6 of `docs/team/tool-critique-round-17.md`.

Roadmap feature id: `profiles-on-any-page` (roadmap "Next: round 17", item 4; architecture §23 R17-4).
Dependencies: `ranked-by-type` (both touch `profiler-tab.ts`).

## What Changes

- In the Aurelia panel, the notices "No Aurelia app on this page yet" and "No Aurelia application detected" get the button "Open a saved profile".
- A valid file shows the Profiler alone, with Load, Compare… and "Close profile"; Record, Reload and profile, Save and Clear are not shown.
- "Close profile" returns to the notice. If an app is detected meanwhile, the normal tabs appear and the file stays shown.

Aurelia 1: not relevant (no app on the page); a profile recorded on Aurelia 1 opens the same way.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `devtools-panel`: ADDED "Open a saved profile without an app", "Profiler for a file only", "Close a file-only profile".

## Impact

`src/panel/panel-app.ts|html` (file-only Profiler state, tab list), `src/sidebar/components/state-notice.ts|html` (bindable action for the panel), `src/panel/tabs/profiler-tab.ts|html` (file-only toolbar), `src/panel/profile-file.ts` (`readProfileFile`, shared by Load and the notice), unit tests for the panel and the notice, one real-DevTools e2e (`e2e/tests/saved-profile-devtools.spec.ts`) with `e2e/fixtures/saved-profile.json` on the fixture's `non-aurelia.html`. User guide "Profiler tab", "Troubleshooting"; Antora `profiler.adoc`.
