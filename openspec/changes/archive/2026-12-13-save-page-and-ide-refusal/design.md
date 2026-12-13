# Design

## Context

`profiler-tab.ts` keeps `page: SavedProfile['page'] = { url, aureliaVersion }`. Round 15 `compare-profiles` added `recorded` (the recorded profile and page while a file is loaded) and `loaded`; Load sets `page = parsed.page`, Close restores `recorded.page`. `start()` and `reloadAndProfile()` close a loaded file and a comparison first. `debugHost.getPageUrl()` is the existing call. No `types.ts` addition, no hook method (architecture §4 unchanged).

## Decisions

**D1 Page read at start.** A private `recordingPage: Promise<SavedProfile['page']> | null`. `start()` (after `startProfiling()` succeeded) and `reloadAndProfile()` (before `reloadAndRecord`, since the reload keeps the URL) set it to `this.debugHost.getPageUrl().then((url) => ({ url, aureliaVersion: this.aureliaVersion }))`, with a getter `aureliaVersion` that returns `this.shell?.aureliaVersion` when it is 1 or 2, else `null` (the one-line replacement of the nested ternary). `stop()`: `const page = await this.recordingPage ?? <read now>` before `show()` (both branches, `'not recording'` included), then `this.page = page`, then `show()`, then `refreshPresent()`. Save is disabled while recording, so the only window left is the short `await` of a promise that started at Start, usually long resolved.

**D2 Loaded files.** Unchanged: Load and Compare use the file's page; Close restores `recorded.page`, which now is the start page.

**D3 S2 gate.** Group 2 starts only after the user sends the result of the manual check in roadmap "Next: round 16" item 4 (twelve results: message, `/api/about` status, `/api/file` status, for root right/wrong × setting off/on).
- Outcome A (`/api/about` refused while the setting is off): no product change. Add the observed statuses to the GIVEN lines of "Missing file is named" and "JetBrains refusal names the setting" and to the e2e stub comment.
- Outcome B (`/api/about` 2xx while the setting is off): in `openEditorUrl`, a 404 for the file is `missing` and a 403 is `refused` (`/api/about` only names the product); unit tests and the e2e stub use the observed statuses; both requirements are MODIFIED to say so.
- Not in when the item starts: group 2 stays open and the item is reported done with group 1 only.

## Copy

None new. Existing texts reused as they are: "Saved <file name>"; "<IDE> could not find <path>. Check that the project root in Settings is the folder <IDE> has open. The path is copied."; "Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again. The path is copied."

## Risks

The page navigates between Start and the URL read. The read starts right after Start succeeds, before any user action in the page, so this needs a page that navigates itself within one eval round trip; accepted.
