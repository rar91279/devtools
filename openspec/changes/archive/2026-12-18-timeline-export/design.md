## Context

Code read on HEAD `b0bf6480` (contracts: `docs/team/architecture.md` section 4; the save and load run in the panel only, no hook call beyond the rows the panel already holds).

- `src/panel/profile-file.ts`: `profileFileName(url, at)`, `savedAtText`, `saveProfileFile`, `readProfileFile` / `parseProfileFile` (format tag, version check, 20 MB cap, shape checks), messages `NOT_A_PROFILE`, `NEWER_FILE`, `TOO_LARGE`. `src/panel/download.ts` `downloadJson(name, text)`.
- `src/shared/hide-secrets.ts` `stringifyHidden(value, pattern)`; `readHidePattern()` in `src/sidebar/preferences.ts` (Store download and Messaging copy use them).
- `src/panel/tabs/timeline-tab.ts`: the panel keeps the rows it received (`append`, `onRows`), filters, layers, virtual list and Event detail all work on that list. `TimelineRow` (`src/shared/types.ts`) holds `payload` (already sanitized by the hook), `detail`, `stack`, `site` and, after `update-causes`, `cause`.
- The Profiler's loaded mode ("Load", "Close profile", `showSaved`) is the pattern to follow.

## Decisions

**D1 File format.** `SavedTimeline { format: 'aurelia-devtools-timeline'; version: 1; savedAt: string; page: { url: string; aureliaVersion: 1 | 2 | null }; dropped: number; rows: TimelineRow[] }` in `types.ts`. `saveTimelineFile(rows, page, dropped, at)` in a new `src/panel/timeline-file.ts` returns `stringifyHidden(saved, readHidePattern())`, so keys matching the setting in `payload` and `detail` become `[hidden]`; `stack`, `site` and `cause` are kept. File name `aurelia-timeline-<host>-<date>-<hhmm>.json` through the host and date helpers of `profile-file.ts`, exported from there (no copy).

**D2 Parse.** `parseTimelineFile(text, bytes)` mirrors `parseProfileFile`: over 20 MB → "This file is larger than 20 MB."; bad JSON or wrong `format` → "This file is not an Aurelia DevTools Timeline."; `version > 1` → "This Timeline was saved by a newer version of the extension."; each row must have a string `id`, a known `layer`, a finite `t` and a string `title`, other fields are kept as read and `detail` values that are not primitives are dropped. A profile file loaded here, or a Timeline file loaded in the Profiler, gets the "not a … file" message.

**D3 Loaded mode.** `timeline-tab` gets `loaded: { name; saved: SavedTimeline } | null`. While set, the list, filters, layers and Event detail work on `saved.rows` instead of the live rows (one getter for the row source, the rest unchanged); Record, Reload and record, Clear and Save are hidden; "Reveal in Elements" and Open in Sources on loaded rows are hidden (no live element; `site` is shown as text); a status line "Loaded from <name>, saved <savedAtText> from <url>" with a "Back to live" button (Components-header button style) clears `loaded`. The live rows keep arriving meanwhile and show again after Back to live. "Caused by" links (from `update-causes`) select rows within the loaded rows.

**D4 Toolbar.** "Save" and "Load" (file input, hidden, opened by the button) at the end of the Timeline toolbar, before `open-actions` if any, with the same words, icons and titles style as the Profiler's ("Save the Timeline as a JSON file. It contains this page's component names, event targets and values, with hidden keys masked."). Save is disabled with no rows.

**D5 Measure.** No measure-first task: the roadmap names none and the work reuses measured paths. Task 4 records the size and save time of a full buffer (the configured maximum rows) in Results as a check.

**D6 Not done.** Saving a loaded file again; merging two files; loading into the hook; Markdown or "for AI" export.

## New types

`SavedTimeline` in `src/shared/types.ts`.

## Risks

- A payload under a key not in the hide list still lands in the file; the Save title says the file holds values, as the Store download does.
- Large buffers make large files; the 20 MB cap applies on load only, the save writes what the buffer holds (checked in task 4).

## Results

Measured with bun on 5000 rows (the largest buffer the setting allows), each row an event-bus or click row with detail, a 4-field payload, a stack, a site and a cause:

- File size 4.3 MB, well under the 20 MB load cap. A default buffer of 500 such rows is about 430 KB.
- `saveTimelineFile` (with the hide mask) took 16 to 20 ms over 5 runs; `parseTimelineFile` of the same text 10 ms. No chunking or worker is needed.

Changes from the design, all small:

- `saveTimelineFile` reads the hide setting itself, as D1 says; the file name helper is `stampedFileName(kind, url, at)` exported from `profile-file.ts`, which `profileFileName` now uses too. `isRecord` and `isTime` are exported from there as well.
- Loaded rows drop their `componentId`: a saved `aui-N` names an instance of another page load and could match a live one, so the Component section, row hover highlight and double-click are off for loaded rows (the Component column still shows the name). Show subscribers, Show in Router and Show in Profiler are hidden while loaded, next to Reveal in Elements and Open in Sources; the stack shows as plain text.
- The shell entry points `showRow` and `showMoment` (Recent updates, Profiler, Store links) go back to live first; Caused by inside the loaded view selects within the loaded rows.
- Ctrl+E, Ctrl+Shift+E and Ctrl+L do nothing while a file is loaded.
- Load stays available while the live Timeline records, since live rows keep arriving in the background.

`bun x openspec validate timeline-export --strict` passes.
