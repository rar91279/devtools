## Why

A profile lives only until Clear, a new recording or closing DevTools. A user cannot keep the profile of a slow navigation, attach it to a bug report or look at it again after a fix (backlog round-12 item 5, `profiler-rethink.md` §9). Comparing two profiles side by side is the larger half and stays in the backlog; saving and loading one comes first.

Roadmap feature id: `profile-export-import` (roadmap "Next: round 13", item 6; architecture §19 R13-6).
Dependencies: none (panel only); built last so the Aurelia 1 profiles of `aurelia1-profiler` can be saved too.

## What Changes

- Profiler toolbar: "Save" with a profile shown, "Load" always.
- Save downloads a JSON file with the profile and the page it came from.
- Load shows a saved profile like a recorded one, with a line naming the file and "Close"; actions that need the live page are disabled.
- Wrong files get a clear message.

Aurelia 1 and 2: same.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: MODIFIED "Profiler toolbar"; ADDED "Save a profile", "Load a profile", "Loaded profile", "Wrong profile file".

## Impact

`src/panel/tabs/profiler-tab.*`, a pure `src/panel/profile-file.ts` (build name and content, parse and validate), `src/shared/types.ts` (`SavedProfile`); no hook change, no permission (`<a download>` and `<input type="file">`); specs, user guide "Profiler tab", Antora `profiler.adoc`, Profiler screenshot.
