## Why

Parity research 2026-12-17, gap 5 (Vue, React and Redux devtools save and load their timelines); roadmap "Next: round 57", order 3; backlog "## Round 57" item 3. Feature ids: `timeline-tab-ui`; reuses the profile save and load of `profiler-tab-ui` (round 12, `profile-export-import`) and the hide-secrets mask (`hide-secrets-in-exports`, round 19). Depends on `update-causes` (the file keeps each row's `cause`) and comes after `table-columns` (both touch the Timeline header and toolbar).

A Timeline recording disappears with the page or the DevTools window; it cannot be attached to a bug report or compared later, while profiles can. The Timeline also applies no hide-secrets mask today, unlike Store and Messaging exports.

## What Changes

- Timeline toolbar: "Save" writes the panel's Timeline buffer to a JSON file (`aurelia-timeline-<host>-<date>-<time>.json`) with the page URL, Aurelia version, save time and the rows, their causes included. Values whose keys match the hide-secrets setting are written as `[hidden]`.
- "Load" opens such a file into a read-only view: the rows show with the usual filters, layers and Event detail; recording, Reload and record, Clear and Save are not offered; a line says "Loaded from <file>, saved <date> from <url>" with a "Back to live" button that returns to the live Timeline, which kept recording meanwhile.
- A file that is not a Timeline file, is newer or is over 20 MB shows the same kind of message as a profile.

Aurelia 1: panel UI only, Aurelia 1 rows save and load the same way; works the same.

## Capabilities

### Modified Capabilities
- `timeline-tab-ui`: save and load the Timeline.

## Impact

- `src/panel/timeline-file.ts` (new, next to `profile-file.ts`, sharing its file-name, size and saved-at helpers by export), `src/panel/download.ts` (reused as is), `src/shared/hide-secrets.ts` (reused), `src/panel/tabs/timeline-tab.ts|html` (two toolbar buttons, a loaded mode), `src/shared/types.ts` (`SavedTimeline`).
- Unit tests for the file format and the loaded mode; real-DevTools e2e save then load on both fixtures; guide and Antora text.
- No hook change, no pre-hook change, no new dependency, permission or manifest change (downloads use the existing anchor download); `e2e/fixtures/aurelia-app/package.json` is not touched.
