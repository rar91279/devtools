# Tasks

Prerequisites (merged): `controller-component-tree` (`aui-N` registry, `tree-changed`, `watch.ts` `setPropertyById`), `aurelia-panel-shell` (`IAnnouncer`, shared `<inspector-view>`), and `state-store-tab` (`e2e/tests/store-devtools.spec.ts` CDP pattern). Every task is test first: write the failing test, see it fail, implement, see it pass. Commands: `bun test`, `bun run lint` (zero warnings), `bun run build`, `bun x playwright test --config=e2e/playwright.config.ts`. No new dependencies. Scenario names refer to `specs/property-watch-and-break/spec.md`.

## 1. Fixture, types and production e2e build

- [ ] 1.1 Add a plain field `note = ''` to `e2e/fixtures/aurelia-app/src/components/counter.ts` that no template reads (spec "Snapshot watch fields": unobserved row). Verify: the existing e2e suites stay green.
- [ ] 1.2 Make the e2e webServer build the fixture with `vite build --mode production` when `E2E_PROD=1` is set (fixture `package.json` script `build:prod`, `e2e/playwright.config.ts` command switch). Verify: with `E2E_PROD=1`, `grep -c "_controller" e2e/fixtures/aurelia-app/dist/assets/*.js` is 0 (capabilities §13.0).
- [ ] 1.3 Add the `// property-watch-and-break` block to `src/shared/types.ts` (design D8) and the `setPropertyWatch` member on the hooks interface. Verify: `bun run lint` passes.

## 2. Page side: `src/hook/property-watch.ts`

All cases in `tests/hook-property-watch.spec.ts` use fake observers `{ subscribe, unsubscribe, subs }`, fake controllers `{ isActive, definition: { name }, viewModel: { $observers } }`, a spied console and an injected `pause` spy (design D11).

- [ ] 2.1 Spec "Watch subscription" (all three scenarios) and "Unobserved and unsupported properties": one subscriber after two on-calls, unsubscribed after off, mode switch keeps one subscriber, missing observer -> `{ error: '<prop> is not observed yet' }` with the property descriptor unchanged, unknown or inactive id -> `{ error: 'Component is detached' }`. Implement `createPropertyWatch` (design D1, D2). Verify: tests pass.
- [ ] 2.2 Spec "Watch log output": exact arguments `'[au] counter.value:'`, old, `'→'`, new; object references passed through; no log after off; the console captured at creation is used even if `console.log` is later replaced (design D3). Verify: tests pass.
- [ ] 2.3 Spec "Break on change" and "Inspector edits never pause": the break line ends with the step-out hint and `pause` is called once; both toggles on give one line; `isSelfWrite() === true` gives a log line and no `pause`. Add the `selfWrite` flag to `watch.ts` `setPropertyById` in `try/finally` and a `tests/hook-live-state`-style test that the flag is false again after a throwing `setValue` (design D4). Verify: tests pass.
- [ ] 2.4 Build check (spec "Break code is not ignore-listed"; design D4, D5): a unit test that runs on `dist/build/hook.js` when it exists asserts it contains `debugger` and no `sourceMappingURL`. Skip it with a message when there is no build. Verify: passes after `bun run build`.
- [ ] 2.5 Spec "Cleanup on detach": the subscriber on an inactive controller unsubscribes without log or pause; `dropComponent(id)` unsubscribes all entries; a later call returns the detached error (design D6). Verify: tests pass.
- [ ] 2.6 Spec "Snapshot watch fields": `annotate` sets `watchable`/`watchReason`/`watch` on depth-0 rows only, `watch` reflects the current state, and v1 gets "Not available for Aurelia 1" (design D7). Verify: tests pass.
- [ ] 2.7 Wire `install.ts`: expose `setPropertyWatch`, call `annotate` where v2 `IControllerInfo` is built, call `dropComponent` for `tree-changed` `removed` ids. No other `install.ts` edits. Verify: `bun test` green, `bun run build` succeeds, `grep -n "_subs\|_controller" src/hook/property-watch.ts` has 0 hits.
- [ ] 2.8 E2E hook contract in `e2e/tests/property-watch.spec.ts` with `injectHook(page)`: the Main Counter `value` watch raises `$observers.value.subs.count` by 1 and the count is back after off; `note` returns the not-observed error; a watched `toggled-panel` property is released after `showPanel` goes false (spec "Watch subscription", "Cleanup on detach", "Snapshot watch fields"). Verify: passes on the default and `E2E_PROD=1` builds.

## 3. Debug host

- [ ] 3.1 `tests/sidebar-debug-host.spec.ts`: the `setPropertyWatch` eval string uses `JSON.stringify` arguments and the `try` wrapper, and `{ error }` maps through `isHookCallError`. Then an in-flight guard: with a never-resolving `inspectedWindow.eval` mock, three property-poll ticks issue one call (spec "Panel stays usable around a pause", "No call pile-up"; design D10). Implement the wrapper and the guard in `checkForPropertyChanges` and the panel poll timers. Verify: tests pass; `grep -rn "chrome\." src/sidebar/components src/panel` finds nothing new.

## 4. UI: `<property-list>` and `<inspector-view>`

Tests in `tests/property-list.spec.ts` and `tests/inspector-view.spec.ts` use `createFixture`, `tasksSettled` and a fake host.

- [ ] 4.1 Spec "Watch toggles in the property list": `watchable` bindable; Watch then Break before Copy only on depth-0 rows with `watchable` defined; accessible names, `aria-pressed`, titles with the key; no toggles on nested, Context or Controller rows; `inspector-view.html` sets `watchable.bind` on Bindables, Properties and custom-attribute bindables (design D9). Verify: tests pass.
- [ ] 4.2 Spec "Toggle interaction and hook reconciliation" and "Toggle errors and timeout": optimistic and busy, then the confirmed state; error revert with the alert text and Retry repeating the same pair; 2 s timeout with fake timers; live-region texts through a fake `IAnnouncer`. Verify: tests pass.
- [ ] 4.3 Spec "Unavailable toggles" and "Detached toggles": `aria-disabled` without `disabled`, `watchReason` title, a click calls nothing; on the `readonly` transition the toggles are off and unavailable with "Component was detached", and "Stopped 2 watches on counter: component was detached." is announced once. Verify: tests pass.
- [ ] 4.4 Spec "Badge and section count": the active toggle has the `watch-on` class; the header shows "1 watched", nothing at 0, and the short "1 watch" span with the full `title`. CSS in `sidebar-app.css` with tokens only, `@container` below 240px, focus-visible reveal and a `forced-colors` block (design D9). Verify: tests pass; no colour literals in the new CSS; `bun run lint` is clean.
- [ ] 4.5 Spec "Row keyboard shortcuts" and "Watch toggle accessibility": `w`/`b` toggle on a focused eligible row; ignored with Ctrl, Alt, Meta or Shift, in the open editor (the text gets `w`) and on unavailable rows; `aria-keyshortcuts="W B"`; toggle `tabindex="-1"`; mousedown focuses the row; `aria-describedby` text "watched, breaks on change"; icons `aria-hidden`. Verify: tests pass.
- [ ] 4.6 E2E UI in `e2e/tests/property-watch.spec.ts` through `panel-bridge.ts`: toggles on the `value` row in the panel and the sidebar, hover and focus reveal (computed opacity), the `note` row shows `aria-disabled` and the title, a 230px container shows "1 watch" with no horizontal scroll, and detach via `showPanel` gives the stale toggles and the announcement (spec "Watch toggles in the property list", "Badge and section count", "Unavailable toggles", "Detached toggles"). Verify: tests pass.

## 5. Real DevTools path (CDP), `e2e/tests/property-watch-devtools.spec.ts`

Reuse the launch and CDP helpers from `store-devtools.spec.ts`. Move them to `e2e/helpers/devtools-cdp.ts` when this second user appears, and update `store-devtools.spec.ts` to import them. Attach CDP to the page target. Run with `E2E_PROD=1`, and include "(production build)" in the describe title.

- [ ] 5.1 Spec "Watch log output" "One message per change" and "Row keyboard shortcuts" "Keyboard path": in the real Aurelia panel, select the Main Counter, move focus to `value`, press `w`, and assert `aria-pressed="true"`. Click `+` and expect exactly one `Runtime.consoleAPICalled` `log` with args `'[au] counter.value:'`, `0`, `'→'`, `1`. Press `w` again, click `+`, and expect no new line. This also checks that the plain letter reaches the extension panel and triggers no DevTools action (UX §5 claim). Verify: passes.
- [ ] 5.2 Spec "Break on change" "Page pauses on write" and "Panel stays usable around a pause": `Debugger.enable`, toggle Break, click `+`, expect `Debugger.paused` and the hint line. Wait 3 s, `Debugger.resume`, and expect the inspector to show `1` within 3 s with no error notice (answers Q1; record it in `docs/team/aurelia-capabilities.md`). Verify: passes.
- [ ] 5.3 Spec "Inspector edits never pause": with Break on, edit `value` to 5 in the inspector. Expect one console line ending in `5`, no `Debugger.paused` within 1 s, and the inspector showing 5. Verify: passes.

## 6. Docs and manual checks

- [ ] 6.1 `docs/user-guide.md`: a "Watch and Break on change" section (toggles, `W`/`B`, the console prefix and filter `[au]`, step out with Shift+F11, "does nothing while breakpoints are deactivated", Aurelia 1 not supported) and a manual checklist. The checklist covers: step-out lands on the writer (spec "Step out reaches the writer"), AZERTY/QWERTZ `W`/`B`, screen-reader row description, forced colours, and both themes' `--accent` contrast. Verify: the checklist is run once in real Chrome and the results are noted in the commit body.
- [ ] 6.2 Final gate: `bun test`, `bun run lint`, `bun run build`, and the e2e suite with and without `E2E_PROD=1` are all green. Go through the drift checklist (architecture §10). Verify: all pass.
