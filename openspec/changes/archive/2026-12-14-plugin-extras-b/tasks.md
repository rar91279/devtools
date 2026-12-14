# Tasks

TDD: the failing test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; `scrollIntoViewIfNeeded` before mouse-based picks; rebuild a changed fixture (v2: `dist` and `dist-prod`) before e2e and normalize its lockfile (no `private-registry.example`). Never assert DOM elements with `toBe`/`toEqual`. Page-facing code inside `try`. Pre-hook unchanged (3753 bytes, at most 3840); `hook.js` under its bar; `manifest.json` and `package.json` unchanged; no new dependency. Never a git worktree. Aurelia 1 first. When CSS changes, run `tests/spacing.spec.ts` and `tests/styles.spec.ts`. Commit each finished group.

## 1. Baseline

- [x] 1.1 (round 43: the round 42 QA A/B against `fe157ce1`, see design Results) On the starting commit: `hook.js` bytes, recording cost idle and Timeline on both fixtures (`HOOK_MEASURE=1`, 3 runs); numbers in `design.md`.

## 2. Value editing

- [x] 2.1 Failing unit tests (`tests/hook-plugins.spec.ts`): `editPluginValue` calls `onEdit` with edit id, value and context; panel rows get context `null`; `edit` removed for plugins without `onEdit`; an object value, an unknown plugin and a throw give `{ error }`.
- [x] 2.2 D1 in `src/hook/plugins.ts`, `src/hook/install.ts`, `src/shared/types.ts`; debug host `editPluginValue`; 2.1 passes.
- [x] 2.3 Failing unit tests (`plugin-content`): a row with `edit` is editable, one without is not; a commit calls `editPluginValue` and re-pulls; an error shows "Could not set Items: <message>" and goes when another result id is shown.
- [x] 2.4 D2 in `src/sidebar/components/plugin-content.ts|html`; 2.3 passes.

## 3. Timeline layer

- [x] 3.1 Failing unit tests (hook): `timeline` called with `record` on start with the layer on, with `null` on stop, layer off, unregister, Clear (then a new `record`) and DevTools close; not called while not recording; an old `record` adds nothing; a throwing `timeline` leaves recording on; titles cut at 200.
- [x] 3.2 D3 and D4 in `src/hook/timeline.ts`, `src/hook/plugins.ts`, `src/hook/install.ts`; `TimelineLayer` gains `plugins`; 3.1 passes; the existing Timeline layer tests pass.
- [x] 3.3 Failing unit tests (Timeline tab): no Plugins chip without a `hasTimeline` plugin; the chip with one; key 6 toggles it; All layers off and Show all with six chips; plugin rows tagged with the label.
- [x] 3.4 D5 in `src/panel/tabs/timeline-tab.ts|html`; 3.3 passes.

## 4. Fixtures and e2e

- [x] 4.1 D6 in `e2e/fixtures/aurelia1-app/src/plugin.js`, then `e2e/fixtures/aurelia-app/src/plugins.ts` (and the compat fixture if it shares the file); rebuild both.
- [x] 4.2 e2e (extend `plugins-devtools` or the Timeline plugin spec; re-grep): the plugin-ui and timeline-tab-ui scenarios, Aurelia 1 three times, Aurelia 2 once.

## 5. Close

- [x] 5.1 Docs for plugin authors: guide Plugins (editable rows, Plugins layer, an example registration with `onEdit` and `timeline`), Antora `plugins.adoc` "Plugin API (experimental)" and the Timeline page's layer list; `docs/team/architecture.md` decision row for the two contract methods.
- [x] 5.2 (round 43: the round 42 QA A/B against `fe157ce1`, see design Results) Re-measure 1.1 on the last commit, interleaved with the starting build; the idle and Timeline numbers must not rise beyond noise; numbers in `design.md`.
- [x] 5.3 `openspec validate plugin-extras-b --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.5 `bun run build`; pre-hook at most 3840 bytes; `hook.js` under the bar.
