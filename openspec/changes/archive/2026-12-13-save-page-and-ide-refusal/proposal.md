## Why

A saved profile can name the wrong page (review S7). `profiler-tab.ts` `stop()` sets `page` only after `show()` and after awaiting `getPageUrl()` and `refreshPresent()`, so a Save pressed in that window writes `aurelia-profile-page-…` or the previous URL; the `'not recording'` branch never sets `page`; and the URL is the one at Stop time, not the page that was recorded. The "could not find <path>" message for JetBrains IDEs (`editor-link.ts:168`) rests on an IDE behaviour nobody has checked (review S2): if `/api/about` answers while "Allow unsigned requests" is off, every refusal now hides the hint that fixes it.

Roadmap feature id: `save-page-and-ide-refusal` (roadmap "Next: round 16", item 4; architecture §22 R16-4).
Dependencies: round 15 `compare-profiles` (built; its loaded/compared file keeps its own page). Group 2 (S2) waits for the user's manual IDE check (ASK USER default: ship group 1 alone if the check is not in when the item starts).

## What Changes

- The Profiler reads the page URL and Aurelia version when recording starts (`start()`, `reloadAndProfile()`) and sets `page` from it before `show()` on Stop, also when Stop answers `'not recording'`.
- A navigation during recording does not change the saved page.
- S2, only after the check: outcome A records the observed statuses in the spec and the e2e stub comment; outcome B splits "missing" and "refused" by the file request's status.
- No new text.

Aurelia 1: the same (the version saved is 1).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "Saved page is where recording started".
- `component-source-navigation`: only with group 2, MODIFIED "Missing file is named" and "JetBrains refusal names the setting" with the observed statuses; that delta is written when the check result is in.

## Impact

`src/panel/tabs/profiler-tab.ts`, `tests/profiler-tab.spec.ts`. Group 2: `src/shared/editor-link.ts`, `tests/editor-link*.spec.ts`, the JetBrains stub in `e2e/`, `openspec/specs/component-source-navigation/spec.md`. No user guide change unless outcome B changes when a message shows (then user guide "Open in editor").
