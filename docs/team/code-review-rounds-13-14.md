# Code review: rounds 13 and 14

Scope: the product and test commits from `d72a893` (plan round 13) to `43ed3d6`, read at HEAD in context. Docs and screenshot-only commits are skipped. Uncommitted work in the tree is ignored. Line numbers are at `4ef506d`, except in nit 11.

## Summary

The two rounds are in good shape. Aurelia 1 support for the Profiler, Memory, leak check and Timeline navigation reuses the existing helpers (`v1.ts`, `vm-hooks.ts`, `createPatches`) and doesn't build a parallel stack. Recording patches are restored on Stop (`vm-hooks.ts:57`). Per-page state is held in WeakMaps (instruction ids, v1 view-model to controller). Buffers stay bounded. The loaded profile file is checked for depth and cycles before it is rendered. The CSS moved to the `--space-*` scale, and no viewport media queries were added. Most new unit tests assert behaviour and use fake timers.

The one must-fix is a hook-safety gap. Round 14 put more code into the part of the page's `publish` wrapper that no `try` protects. The should-fixes are mostly duplication, timer injection, flaky waits, and two assumptions that nobody has checked. The large modules (`install.ts`, `sidebar-debug-host.ts`, `sidebar-app.css`) keep growing and need a split before round 16.

Counts: **1 must-fix, 8 should-fix, 11 nits.**

## Must-fix

**M1. A throw in the Timeline's publish tap reaches the page's router.**
`src/hook/timeline.ts:382-388`: `publishTap` runs inside `try {} catch {}`, but `recordPublish(this, channel, message)` runs unguarded before `orig.apply`. Round 14 sends every aurelia-router `router:navigation:*` publish through `recordV1Navigation` (`timeline.ts:277-306`). Whenever the profiler records on Aurelia 1, this path also runs (`timeline.ts:503,507`). It calls the profiler, walks `viewPortInstructions`, sanitizes the event, and in `src/hook/router-v1.ts:113` runs `String(output)` on the rejection reason. `String(Object.create(null))` and `String(Symbol())` throw a TypeError. That error escapes into aurelia-router's `publish('router:navigation:error')`, so a DevTools recording would break the app's navigation error handling.
Suggestion: move `recordPublish` into the existing `try`, so one bad event costs one row and never the page's publish. Add one test to `tests/hook-timeline.spec.ts` that publishes `router:navigation:error` with `{ result: { output: Object.create(null) } }` and expects `publish` not to throw.

## Should-fix

**S1. The pre-hook has no size headroom left.**
`src/prehook/prehook.ts`. The build is 3939 bytes against the 3940 limit (commit `5d0bc3a`, `e2e/tests/prehook.spec.ts` size test). To get there, round 14 dropped the second `MAX` constant and the opt-out default parameters, and the next fix will have to find bytes again. Suggestion: in round 15, look for real savings before adding any feature. One candidate: move the Redux shim's `send`/`subscribe` bookkeeping into the full hook and leave only the record push in the pre-hook. Then agree on a fixed headroom (for example 100 bytes) in the size test.

**S2. The 'missing file' outcome rests on an IDE behaviour nobody has checked.**
`src/shared/editor-link.ts:168`: a 403/404 for the file together with a 2xx `/api/about` is now reported as "could not find <path>". This assumes the IDE refuses `/api/about` while "Allow unsigned requests" is off. The round 12 spec assumed the opposite: its refused message took the IDE name from `/api/about`. The e2e stubs encode the new assumption, so no test can show which one is right. If `/api/about` answers regardless of the setting, every refusal now hides the one hint that fixes it.
Suggestion: check once against a real WebStorm with the setting off and record the result in `openspec/specs/component-source-navigation/spec.md`. If `/api/about` answers anyway, base the split on the status code (404 means missing, 403 means refused) instead of on `/api/about`.

**S3. The same Aurelia 1 lookups are written out several times.**
- `src/hook/leaks.ts:65-66`, `src/hook/memory.ts:125` and `src/hook/install.ts:145-149` each select "version 1 records that have a root controller" in their own way.
- `V1_CONTROLLER = ['bind', 'attached', 'detached', 'unbind']` appears in both `src/hook/profiler.ts:63` and `src/hook/leaks.ts:44`, while `src/hook/vm-hooks.ts:5` already holds the same four names inside `V1_HOOKS`.

Suggestion: add one `v1Roots(records)` helper to `src/hook/v1.ts` (or `apps.ts`) and export `V1_CONTROLLER_HOOKS` from `vm-hooks.ts`, so `V1_HOOKS` is built from it.

**S4. The Timeline hook uses the global `setTimeout`.**
`src/hook/timeline.ts:287` and `:475` call the page's `setTimeout` directly. Every other hook module takes timers through its deps (`profiler.ts:14`, `tree.ts:223`, `updates.ts:17`, `stream.ts:9`, all fed from `install.ts:122`). Because of that, `tests/hook-timeline.spec.ts:27` has to wait for real macrotasks (`macrotask()`, used 5 times).
Suggestion: add `setTimeout` to `TimelineDeps`, pass `timers.setTimeout` from `install.ts`, and drive the tests with a fake clock.

**S5. The JSON download is duplicated, and its error branch can never run.**
`src/panel/tabs/profiler-tab.ts:312-326` copies the Blob, anchor and revoke code of `src/panel/tabs/store-tab.ts:591-598`. On top of that, it wraps `link.click()` in `try/catch` to show `NOT_SAVED` ("Chrome did not save the file."). `click()` doesn't throw when Chrome blocks or cancels a download, so that message is dead code.
Suggestion: add one `downloadJson(name, text)` helper (for example `src/sidebar/download.ts`) for both tabs, and drop `NOT_SAVED` together with its catch.

**S6. Some tests wait a fixed time instead of waiting for a condition.**
- `tests/hook-profiler.spec.ts:558`: a real 30 ms `setTimeout` inside a unit test that otherwise uses `s.tick(30)`. Return a promise resolved by the test instead.
- `e2e/tests/prehook.spec.ts:124`: `waitForTimeout(4000)`. Use `expect.poll(() => page.evaluate(patched), { timeout: 6000 })`, so the test finishes as soon as the pre-hook stands down.
- `e2e/tests/profiler.spec.ts:25,54,85,120` and `e2e/tests/aurelia1-devtools.spec.ts:314,327,442,572`: 100-300 ms sleeps before Stop or before asserting that nothing else arrived. For the profiler, poll the "Recording… N activities" status, which line 53 already reads. For the "nothing more" checks, poll until the row count has been the same for two reads.

**S7. The saved profile can carry the wrong page.**
`src/panel/tabs/profiler-tab.ts:269-271`: `page` is set only after `show()` and after waiting for `getPageUrl()` and `refreshPresent()`. A Save pressed in that window gives `aurelia-profile-page-…` and the previous URL. The `'not recording'` branch (`:265`) never updates `page` at all. It also stores the URL at Stop time rather than the page that was recorded.
Suggestion: read the URL in `start()` and `reloadAndProfile()` and set `page` before `show()`. As a side effect, the nested ternary for `aureliaVersion` at `:271` becomes a one-liner.

**S8. The detected version is stored in three page globals.**
`src/sidebar/sidebar-debug-host.ts:239` and `:423` now read `hook.version || __AURELIA_DEVTOOLS_DETECTED_VERSION__ || __AURELIA_DEVTOOLS_VERSION__`. The pre-hook stopped writing `__AURELIA_DEVTOOLS_VERSION__`, but `detector.ts:28` and `devtools.ts:320,383` still write it, `devtools-optout.ts:49` clears it, and `contentscript.ts:17` reads it from the isolated world, where the page's globals aren't visible. Suggestion: pick one source (the hook's `version`, with `__AURELIA_DEVTOOLS_DETECTED_VERSION__` as the fallback before the hook exists) and remove the rest in one change.

## Nits

1. `src/panel/tabs/components-tab.ts:546-567`: `selectComponent` now always returns `true`, so its `boolean` result, the `!!parent && …` in `selectParent` and `PanelApp.selectComponent`'s return value (`panel-app.ts:290`) are vestigial. Make it `void`.
2. `src/hook/overlay.ts:277`: every `mousemove` now runs `innermostTemplateController`. It `.map`s every template-controller child's views before `.find`, so a component with a 1000-row `repeat` pays O(rows) per move. Use a lazy loop that stops at the first hit, and skip the work when the element under the pointer hasn't changed.
3. `src/hook/leaks.ts:270-274`: `reasonsOf` recomputes `withRoot()` and rescans every signaler list with `bindings.some(list.includes)` for each leaked component. Collect the signal lists once per report.
4. `src/hook/profiler.ts:179`: `v1Start` reads `self.isBound` before the `self?.behavior` guard on the next line. Swap the order, or drop the `?.`.
5. `src/hook/install.ts:343`: a comment plus a 190-character one-liner, the fourth `aurelia-composed` listener (`:302`, `:313`, `:322`, `:336`). Fold the Aurelia 1 composed work into one handler.
6. `src/sidebar/components/settings-page.ts:106`: `this.ides.length || this.editor?.port ? 'not answering' : 'no IDE found'` inside a template literal relies on operator precedence. Name the reason in a `const` first.
7. `src/sidebar/components/settings-page.ts:73`: `jetbrainsPorts` is a public, mutable test seam ("e2e points it at stub servers") in product code. Prefer passing the ports through the existing stub-port route the e2e helpers use, or mark it `readonly`.
8. `src/panel/profile-file.ts:39-44`: `isSpan` checks `request.url` but not `request.timing` or `status`. A hand-edited file with `timing: { connect: "x" }` reaches `ms()` at `profiler-tab.ts:495`. Text bindings keep it XSS-safe, but a throw in a getter blanks the detail. Check that those fields are numbers.
9. `src/panel/tabs/timeline-tab.ts:558`: `this.stick || this.atTop`. With newest-first, `stick` is only a cached copy of `atTop` (set in `onListScroll`). Keep one of them.
10. `src/prehook/prehook.ts:116-129`: `quiet()` isn't idempotent. A `teardown()` after a stand-down runs `untrap` and the Redux restore a second time, and can replace a Redux global the page set after the stand-down with the older `real`. It's rare (it needs an opt-out page and a late event), but a `keep = 2` marker set in `quiet` and checked in `teardown` costs only a few bytes.
11. `src/panel/tabs/components-tab.html:79` (commit `43ed3d6`, which landed during this review): the restore note is a `role="status"` paragraph that is inserted together with its text by `if.bind`. Screen readers often miss a live region that appears with its content already in it. Keep the region in the DOM and change only its text, or announce through `IAnnouncer` as the full-match branch already does (`components-tab.ts:316`). The rest of that commit is clean: one pure, tested helper (`selection-path.ts`), and the timer is cleared on detach and on user selection.

## Hot spots across src/

| File | Lines | Commits (all time) | Health |
|---|---:|---:|---|
| `src/hook/install.ts` | 3284 | 58 | Too large to reason about: wiring, eval API, v1 listeners and feature glue in one closure. Highest risk for hook-safety slips like M1. |
| `src/sidebar/sidebar-app.css` | 2033 | 66 | Every shared component's styles in one file, against the `foo.css` pairing convention. Frequent merge collisions between parallel developers. |
| `src/sidebar/sidebar-debug-host.ts` | 1754 | 71 | The most-changed file. It holds `chrome.*` access, editor-open messaging (`notOpened`, `editorChoice`, `locateForEditor`) and frame probing. Cohesion is slipping. |
| `src/sidebar/components/inspector-view.ts` | 1360 | 38 | Large but stable this round. |
| `src/panel/tabs/messaging-tab.ts` | 1018 | — | Large and stable. Still has its own `unsupported` gate while Profiler and Memory dropped theirs. |
| `src/shared/types.ts` | 782 | 69 | Fine as a type bag, but very churny: every feature touches it. |
| `src/hook/timeline.ts` | 613 | 24 | Now mixes the generic row pipeline with Aurelia 1 navigation state (`v1Navigating`, `historyRows`). The v1 adapter belongs in `router-v1.ts`. |
| `src/panel/tabs/timeline-tab.ts` / `profiler-tab.ts` | 715 / 552 | 27 / — | Healthy: getters for template state, clear actions. `profiler-tab.ts` gained file I/O that belongs in a helper (S5). |

## Recommended cleanups for rounds 15 and 16

1. **Split `src/hook/install.ts`.** Each feature (profiler, leak check, memory, timeline, routers) gets an `installX(deps)` that returns its eval API. Add one `aurelia-composed` / `au-started` dispatcher, and wrap every page-facing patch body in one guard helper so M1 can't recur.
2. **Take editor-open out of `sidebar-debug-host.ts`.** Move `notOpened`, `editorChoice`, the locate and open flow and the clipboard fallback into `src/sidebar/editor-open.ts`, behind the existing `IEditorOpener`. The debug host keeps only the `chrome.*` calls.
3. **Gather the Aurelia 1 code into one place.** `v1Roots`, the controller hook names and the v1 navigation adapter (moved from `timeline.ts` to `router-v1.ts`), plus one version global (S3, S8).
4. **Split `src/sidebar/sidebar-app.css` per component** (`settings-page.css`, `inspector-view.css`, …) using the Vite pairing that already exists. Start with the sections touched most this round.
5. **Make the tests deterministic.** Inject timers into the timeline (S4), replace the fixed e2e sleeps with polls (S6), share `downloadJson` (S5), and give the pre-hook a byte budget with headroom (S1).
