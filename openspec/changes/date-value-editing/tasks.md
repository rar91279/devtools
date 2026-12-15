# Tasks

TDD: a failing test first, then the code. Developers run only the touched spec files (`bun test <files>`, the targeted e2e) and `bun run lint` (zero warnings, includes tsc); QA runs the full suite once at the end. E2E headless, never `HEADED`. Never stop, kill or reuse the user's servers on 4173, 4180, 4181, 5173, 4190 and 4191; never edit, revert or commit `e2e/fixtures/aurelia-app/package.json`. After a fixture change rebuild it (v2 `dist` and `dist-prod`, v1 build) before e2e, since running fixture servers are reused. Never open a real IDE or editor. Pre-hook at most 3840 bytes and unchanged, `hook.js` under 249,800 bytes; `manifest.json` and `package.json` unchanged; no new dependency; fixture lockfiles without `private-registry.example`. Unit tests that depend on the zone set `process.env.TZ = 'Europe/Berlin'` and restore it. Never assert DOM elements with `toBe`/`toEqual`. Never a git worktree. Commit each finished task.

## 1. Hook (Aurelia 1 and 2)

- [x] 1.1 Failing unit tests for "Built-in value rows" (Date, Invalid Date, iframe Date: type `date`, `canEdit: true`, value text unchanged) and the unchanged bigint `canEdit: false`; then set the type and `canEdit` in `setValueOnDebugInfo` (`src/hook/debug-values.ts`). Grep every reader of row type `object` for Dates (`format.ts` `typeClass`, Copy, filter, `pushedType`) and keep their output.
- [x] 1.2 Failing unit tests for "Date writes build a new Date in the page" (new object through the observer, array `splice`, iframe realm via a happy-dom iframe or a second realm's `Date`, subclass, the three refusals, the old object unchanged); then `setDatePath` in `src/hook/property-path.ts` (design D2, D3), wired in `src/hook/install.ts` next to `setPropertyPath`, and the method type in `src/shared/types.ts` if the hook interface lists `setPropertyPath`.
- [x] 1.3 Rendered binding test with `createFixture` (a component showing `${createdAt.toISOString()}`): `setDatePath` updates the text after `tasksSettled()`.

## 2. Debug host

- [x] 2.1 Failing unit test: `setDatePath('aui-1', ['createdAt'], 0)` evaluates code ending with `, ["createdAt"], 0)` and maps a missing hook to `{ error: 'DevTools hook not available' }` like `setPropertyPath`; then `setDatePath` in `src/sidebar/sidebar-debug-host.ts`.

## 3. Property list

- [x] 3.1 Failing unit tests for `parseDateInput`, `localDateText` and `zoneLabel` (scenario "Conversion", the year-50 case, `(UTC)`, `(UTC+5:30)` with `Asia/Kolkata`, a spring-forward gap time); then the three pure functions in `src/sidebar/components/property-list.ts` (design D4 to D6).
- [x] 3.2 Failing rendered tests (`createFixture`, `tasksSettled`) for "Field, zone and title", "Daylight-saving offset follows the field", "Unchanged keeps milliseconds", "Changed field writes the instant", "Escape cancels", the paste cases, the empty-field cases and "Store state date"; then the editor in `property-list.ts|html`: `date` editable only with an `owner` and no own `setValue`/`setPath` (D7), the `datetime-local` input with `step="1"`, the zone label, the title, Enter/blur/Escape, paste, and the write through `debugHost.setDatePath`. Logic in getters or the view-model, not in template expressions.
- [x] 3.3 Failing unit test for "Push after an edit" (`applyPushedValue` and the shell's push path through `pushedType`); then keep `date` and show `Date <ISO>` (D8).
- [x] 3.4 Style the zone label in the existing `src/sidebar/styles/*.css` file for the inspector with tokens only (`--text-muted`, `--space-1`); check that the picker follows light and dark through the inherited `color-scheme`. No new token, no per-component CSS file.

## 4. Fixtures and e2e

- [x] 4.1 Render `createdAt` in both `plain-note` templates (v2 `e2e/fixtures/aurelia-app/src/components/plain-note.html`, v1 `e2e/fixtures/aurelia1-app/src/components/plain-note.html`) as `<time class="plain-note-date">${createdAt.toISOString()}</time>`; grep `plain-note` in `e2e/` and `tests/` and keep every test that reads its nodes or text passing; rebuild both fixtures.
- [x] 4.2 E2E in real headless DevTools (new spec, for example `e2e/tests/date-edit-devtools.spec.ts`): edit `createdAt` in the panel on the v2 (4192) and v1 (4175) fixtures and once in the Elements pane on v2, by typing into the `datetime-local` segments without opening the picker popup; assert `.plain-note-date` and the row text within 500 ms, Escape leaves the page unchanged, and the zone label is visible. `scrollIntoViewIfNeeded` before any mouse pick.

## 5. Docs and close

- [ ] 5.1 `docs/user-guide.md` and the Antora inspector page: how to edit a date (local time, zone label, exact time in the title, paste an ISO time with a zone, where dates stay read only); add one screenshot of a date row being edited to `e2e/docs/screenshots.spec.ts` and the Antora page, generated and checked by eye in light DevTools.
- [ ] 5.2 Sync the delta requirements into `openspec/specs/component-live-state/spec.md` and `openspec/specs/component-inspector/spec.md`; fill design Results (commits, test counts, `hook.js` size); `openspec validate date-value-editing --strict`; `bun run build`.
