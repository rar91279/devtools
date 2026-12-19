## Context

Code read on HEAD `e5a9e1bb`. Architecture contract (docs/team/architecture.md section 4): the UI pulls through `chrome.devtools.inspectedWindow.eval` calling hook methods; only the DevTools page and the panel host touch `chrome.*` (plus `src/shared/open-resource.ts`). No `types.ts` addition.

Promise-form sites at HEAD:

- `src/devtools/devtools.ts`: `evalIn` (56-57, frame or top), and the direct `inspectedWindow.eval` calls at 217, 255, 265, 329, 336, 353, 368, 393.
- `src/sidebar/sidebar-debug-host.ts`: `evalAt` (552-560, the only eval site; `evalIn` and `evalExpression` wrap it), `pageDocuments` `getResources` (258).
- `src/shared/open-resource.ts`: three `getResources` calls (10, 23, 35) and two `getContent` calls (15, 39).
- Stay callbacks (Promise only since 152): `panels.create` (449), `elements.createSidebarPane` (230), `sources.createSidebarPane` (422), `setOpenResourceHandler` (399, no result). `inspectedWindow.reload` (host 448) returns nothing.

Version gates below 151: `src/sidebar/devtools-shell.ts:55-73,107` (`PERFORMANCE_TRACK_MIN_CHROME`, `chromeMajorVersion`, `isPerformanceTrackSupported`), `settings-page.ts:16,50,224-233`, the `performance-track-supported` bindings in `panel-app.html:101` and `sidebar-app.html:92`; hook `install.ts:80-84,95` and `updates.ts:132` (`typeof WeakRef`/`FinalizationRegistry`). `interactions.ts:99` reads `supportedEntryTypes`, a feature check rather than a version gate: kept.

Tests: `tests/setup.ts:95-112` mocks `eval` in callback form (`setEvalImplementation`, `setEvalToReturn`); `tests/sidebar-debug-host.spec.ts` touches it 209 times, `devtools-panel.spec.ts` 33, `open-resource.spec.ts` 7.

## Verify first

1. In `@types/chrome` and the Chrome extension docs: `inspectedWindow.eval` without a callback resolves `{ result, exceptionInfo }` and does not reject for a page exception or `E_NOTFOUND` (both come in `exceptionInfo`). If a rejection is possible (extension context gone), map it to the callback's `(undefined, { isError: true, code: 'E_FAILED' })` so callers keep today's path.
2. `grep -rn "chrome\.devtools" src` once more: no site beyond the list above.
3. Which tests assert the callback argument (`expect.any(Function)` as the last `eval` argument, `mock.calls[n][1]` called as a function): those change; tests that only set an implementation stay through the D3 mock.
4. `bun x tsc` accepts the Promise overloads of `eval<T>` with and without `options`.
5. No unit or e2e spec reads `minimum_chrome_version` "111" or "Needs Chrome 128" except `tests/panel-app.spec.ts:1147-1162` and the settings specs.

## Decisions

**D1 One adapter per module, callback shape inside.** `devtools.ts` `evalIn` and the host's `evalAt` call `chrome.devtools.inspectedWindow.eval(expression, options?)` and pass `({ result, exceptionInfo })` on to the same callback as today. The direct `eval` calls in `devtools.ts` go through `evalIn(null, …)` (they read the top frame), so the module has one eval site. Fire-and-forget calls (217, 255, 336) `void` the promise and keep no callback. Reason: 130-odd host callers and their tests keep their shape; the change is the platform call, not the app code.

**D2 Resources.** `open-resource.ts` and the host's `pageDocuments` `await getResources()` and `await resource.getContent()` (`.content ?? null`). The `typeof getResources !== 'function'` guards stay (the reader also runs where `chrome.devtools` is absent: tests and the Sources pane before attach).

**D3 Test mock.** `tests/setup.ts` wraps the `eval` mock: when no callback is passed it calls the current implementation with a capturing callback and returns `Promise.resolve({ result, exceptionInfo })`. `setEvalImplementation`, `setEvalToReturn` and specs that call `mockImplementation` keep working. A `getResources` mock answers both forms the same way.

**D4 Gates.** Delete `PERFORMANCE_TRACK_MIN_CHROME`, `chromeMajorVersion`, `isPerformanceTrackSupported`, the `performanceTrackSupported` bindable and getters, `PERFORMANCE_TRACK_UNSUPPORTED` and their tests; the checkbox is always enabled. In the hook, `new WeakRef(controller)`, `new FinalizationRegistry(…)` and `released.register` without the guards; `updates.ts` `refOf` is `new WeakRef(binding)`.

**D5 Sources pane flake (small extra).** First a unit test in `tests/sources-app.spec.ts` or the host spec: two `selectComponentByKey` reads where the first answers last. If the pane then shows the first (older) answer, add a sequence check so only the newest read applies, in the shared code that applies a selection read. If the test passes at HEAD, the cause is not confirmed: leave the code and record it in the commit body.

## Byte budget

Hook `build/hook.js` 249,030 → 248,902 measured with D4's hook part on HEAD (-128). Pre-hook and `hook-plugins.js` unchanged.

## Risks

- A Promise-form call the types allow but Chrome 151 does not support would fail every panel read. QA runs the full e2e on Chromium 151.0.7922.34, which covers every eval path.
- `EDGE=1`: Edge must be 151 or later to load the extension; QA records the Edge version.
