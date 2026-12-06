# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. File

- [ ] 1.1 `tests/profile-file.spec.ts`: `profileFileName('http://localhost:4173/users/1', new Date(2026, 11, 6, 14, 12))` is `aurelia-profile-localhost-2026-12-06-1412.json`; `parseProfileFile(saveProfileFile(snapshot, page))` returns a profile equal by `JSON.stringify`.
- [ ] 1.2 Unit: not JSON, missing `format`, `version: 2`, `profile.version: 2`, 21 MB give the error texts exactly (design "Copy").

## 2. Profiler tab

- [ ] 2.1 Unit: toolbar without a profile is Record, Reload and profile, Load, Clear; with a profile Save is shown after Load; Load is disabled while recording.
- [ ] 2.2 Unit: a loaded profile shows the loaded line exactly; Select in Components, Open in Sources, Open in editor and Show in Timeline are disabled with "Not available for a loaded profile"; Copy URL is enabled; Close returns to the empty state.
- [ ] 2.3 Unit: Save creates a blob URL, clicks an `<a download>` with the file name and revokes it; announces "Saved <name>".

## 3. E2E, docs, build

- [ ] 3.1 `profiler.spec.ts`: Record, click User 1, Stop, Save (`page.waitForEvent('download')`), Clear, Load the saved file (`setInputFiles`): the same activity names are listed and the loaded line is shown.
- [ ] 3.2 Sync `openspec/specs/profiler-tab-ui`; user guide "Profiler tab" (Save and Load, what the file contains); Antora `profiler.adoc`; Profiler screenshot.
- [ ] 3.3 `bun run build`.
