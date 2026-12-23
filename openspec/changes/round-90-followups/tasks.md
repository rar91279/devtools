# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. 0 hook bytes. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; results in design.md.

## 2. Build

- [x] 2.1 Proof per frame (D1, D2, D4): `getPackageVersions(frameURL)` keeps a `script` URL only when the app's frame lists it, an `sm-script` URL only on a single-document page with no frame selected; cache keyed by frame. Unit first with the two-apps case (top bundled app, CDN iframe).
- [x] 2.2 One app of that major (D3) in `aureliaPackageVersion` and its callers (Overview, Settings footer, Plugins); unit first.
- [x] 2.3 `settings-page.ts`: one `exactVersion` getter for `pageVersionLabel` and `pageVersionTitle`.
- [x] 2.4 Docs: user guide (Settings footer, Overview), `settings.adoc`, Overview Antora page: the exact version shows only when the app's own frame loaded the versioned file and holds one app of that version.
- [x] 2.5 `docs/team/backlog.md` "Round 91": the rows marked built.

## 3. QA

- [x] 3.1 QA: unit, lint, build; `package-versions-devtools`, `overview`, `settings` and `plugins` e2e specs headless, `HEADED=1` and `SLOW=4`; the 0ecfd033 fix (`profiler-devtools` Ctrl+E test, around `:274`) headless, `HEADED=1` and `SLOW=4`; ponytail review.
