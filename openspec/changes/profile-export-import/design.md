# Design

## Context

The Profiler keeps the stopped `ProfileSnapshotV3` in the tab (`profiler-tab.ts` `show(snapshot)`). Component ids (`aui-N`), source lookups and the Timeline clock refer to the live page, so they mean nothing for a profile from a file.

## Decisions

**D1 File.** `SavedProfile` (`architecture.md` §19.1): `{ format: 'aurelia-devtools-profile', version: 1, savedAt: <ISO>, page: { url, aureliaVersion }, profile }`, `JSON.stringify` with two-space indent. Name `aurelia-profile-<host>-<yyyy-mm-dd-hhmm>.json` (local time; `host` from the page URL, `:` replaced by `-`, else `page`).

**D2 Save.** `new Blob([...], { type: 'application/json' })`, `URL.createObjectURL`, a temporary `<a download>` clicked, URL revoked after the click. Announce "Saved aurelia-profile-localhost-2026-12-06-1412.json". If the click throws: "Chrome did not save the file."

**D3 Load.** A hidden `<input type="file" accept="application/json,.json">` opened by "Load". Files over 20 MB are refused. Parse: not JSON or `format` missing → not a profile; `version > 1` → newer; `profile.version !== 3` → not a profile. Loading while recording is disabled (Load is disabled while recording).

**D4 Loaded view.** `source: 'file'` on the tab state. Above the Activities list a line (`role=status`): "Loaded from <file name> (saved <yyyy-mm-dd hh:mm> from <url>)." and a "Close" button that returns to the last recorded profile or the empty state. Record also closes the loaded profile. Select in Components, Open in Sources, Open in editor and Show in Timeline are disabled with the title "Not available for a loaded profile"; Copy URL works. Unknown span kinds render as Other rows.

## Copy

- "Save", title "Save this profile as a JSON file. It contains this page's component names and request URLs."
- "Load", title "Load a profile saved with Save".
- Saved: "Saved aurelia-profile-localhost-2026-12-06-1412.json" (announced).
- Loaded line: "Loaded from aurelia-profile-localhost-2026-12-06-1412.json (saved 2026-12-06 14:12 from http://localhost:4173/users/1)." Button "Close".
- Disabled title: "Not available for a loaded profile".
- Errors (notice, `role=alert`): "This file is not an Aurelia DevTools profile.", "This profile was saved by a newer version of the extension.", "This file is larger than 20 MB.", "Chrome did not save the file."

## Risks

A download from a DevTools extension page could be blocked by enterprise policy: the error line says so. Saved files hold request URLs with query strings (ASK USER default: as they are, the Save title says so).

## As built

- The page URL is read with `location.href` at Stop (`getPageUrl()` on the debug host) and kept with the profile, so a later navigation does not change what Save writes. The bridged e2e panel answers it from the fixture page.
- Save is shown only when the profile has results, like the view switch; an empty recording has nothing worth saving.
- The file name uses the URL's hostname (no port); `:` in an IPv6 hostname becomes `-`.
- Loading does not touch the page: no tree refresh, and Timeline moments sent from the Timeline tab are ignored while a loaded profile is shown.
