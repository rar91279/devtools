# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181 or the user's 6334x IDEs).

## 1. Outcome

- [x] 1.1 `tests/editor-open.spec.ts`: file 404 + about 200 → `missing`; file 404 + about 404 → `refused`; file 200 → `opened` (D1).
- [x] 1.2 `editorUrl`/`editorTemplate` with `port: 63343` gives `http://localhost:63343/api/file/…`; `parseEditorPrefs` drops a stored port outside 63342-63352 (the in-memory choice is not range-checked, so the e2e can choose a stub on a free port).

## 2. Messages

- [x] 2.1 `sidebar-debug-host` unit: the missing-file and no-answer copy exactly (design "Copy"); path copied.
- [x] 2.2 Link handler unit: `missing` falls back to Sources.

## 3. Settings

- [x] 3.1 `settings-page` unit: with a stubbed probe answering WebStorm on 63342 and RustRover on 63343 the "IDE" select lists both in port order; choosing RustRover stores `port: 63343`; "Search again" scans once more; not shown for VS Code.
- [x] 3.2 Unit: nothing found → "Port 63342 (no IDE found)"; stored 63343 not answering → "Port 63343 (not answering)" selected.

## 4. E2E, docs, build

- [x] 4.1 `open-in-editor-devtools.spec.ts`: two stub servers on free test ports (`/api/about` "WebStorm" / "RustRover"), scan range pointed at them; choose RustRover in Settings, Open in editor reaches the second server; the second server answering 404 on `/api/file` and 200 on `/api/about` shows the missing-file message.
- [x] 4.2 Sync specs; user guide "Open in editor" (IDE select, missing file) and Troubleshooting; Antora pages; Settings screenshot.
- [x] 4.3 `bun run build`. Still open: the user's check with real WebStorm and RustRover is manual.
