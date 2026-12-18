## Context

Code read on HEAD `cb0467be`.

- `src/devtools/devtools.ts`: `PREF_HOOK_CALLS` rows `{ key, also?, method, args: (on: boolean) => unknown[] }`, applied by `applyPrefs()` after each hook install and by the `storage` listener; `readFlag` reads booleans only. Contracts: architecture section 4, "UI <-> page" (pull via `inspectedWindow.eval` on `__AURELIA_DEVTOOLS_GLOBAL_HOOK__`).
- `src/sidebar/preferences.ts`: `PREF_HIDE_KEYS = 'au-devtools.hideKeys'`, `readHideKeys()` returns the stored text, or the default when unset or invalid; `secretPattern(text)` gives `RegExp | null | 'invalid'` (null for empty).
- `src/hook/agent-tools.ts`: `const SECRET = new RegExp(DEFAULT_HIDE_KEYS, 'i')`, used by `mask` and `rows`.
- `e2e/tests/table-columns-devtools.spec.ts:150`: the list test drags handles after rows arrive; `drag()` asserts `elementFromPoint` hits the handle, and `resizeAndHide` polls a row cell width against the header. The round 58 Memory drag failure had the same shape (a summary rendered after the table and moved it, fixed in `3c93128c`).

## Decisions

**D1 Measure first (flake).** Run the Aurelia 2 list test under load: `bun x playwright test --config=e2e/playwright.config.ts "Store, Messaging and Router history columns" --repeat-each=20 --workers=4` (both fixtures run; count Aurelia 2), then once more with `--workers=6` if 0 failures. For each failure record the step (the failing line and message). Likely suspects, in order: (a) a row or notice renders between `box()` and the mouse press, so the drag misses the handle (the Memory case); (b) the Store log's first action is not yet in view when `resizeAndHide` reads `before`; (c) after reopening, `kept()` reads a scope before the tab restored its stored columns. Fix the cause found: a test wait on the layout that moves (a, b) or a product fix if the stored columns apply late (c). No sleeps. If 0 of 80 fail, record the counts in Results and leave the test unchanged (a watch for the QA run).

**D2 Hide pattern into the hook.** Add one row `{ key: HIDE_KEYS_PREF, method: 'setHideKeys', args: () => [readHideKeys()] }` and keep `applyPref` calling `row.args(readFlag(row.key))` (the extra boolean is ignored). Import `readHideKeys` from `../sidebar/preferences` (the devtools page already imports `readEditorPrefs` from there). The literal key is checked against `PREF_HIDE_KEYS` like the other literals.

**D3 Hook side.** `installAgentTools` keeps a `let secret: RegExp | null = new RegExp(DEFAULT_HIDE_KEYS, 'i')` and returns (or exports) `setHideKeys(text: string)`: `const p = secretPattern(String(text)); if (p !== 'invalid') secret = p;`. `mask` and `rows` read `secret`; when `secret` is null nothing is masked (`stringifyHidden` already takes a null pattern); `rows` must also guard `secret?.test(name)`. `install.ts` exposes `setHideKeys` on the hook. A hook from an older build has no `setHideKeys`; `hookCall` already checks `typeof hook[method] === 'function'`.

**D4 Words.** Settings hint: "Values of these keys are replaced with [hidden] in exported files, copied JSON and agent tools. Leave empty to keep every value." Guide "Agent tools": "Values under keys matching your Hide values setting (Settings) show `[hidden]`; by default `password`, `token`, `secret`, `cookie`, `session` and similar." Remove the "not applied" sentence. Same in the Antora page.

No `types.ts` addition (the hook method takes a string and returns nothing).

## Results

- D1 (flake). `--repeat-each=20 --workers=4`: 40 of 40 passed (20 Aurelia 2). `--workers=6`: 1 of 40 failed, Aurelia 2 repeat 17, at line 163: `TypeError: window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog is not a function`. The panel's app was up but the devtools page had not yet installed the page hook, so the global was still the pre-hook object, and `expect.poll` fails at once on a throw instead of retrying. None of the suspects (a)-(c): a test race, no product cause. Fix in `fc7284fb`: both hook polls in the file use optional calls (`?.getMessageLog?.(0)?.recording`, `?.configureTimeline?.()?.recording`) and retry until the hook is there. After it: `--workers=6` 40 of 40.
- D2-D4 as designed. `setHideKeys` keeps the last valid pattern on an invalid one and masks nothing on an empty one. The e2e uses `^label$` (the fixture counter has no `count` key) and checks that emptying the field shows the value again. A frame that leaves the shown set gets the stored pattern again, not an "off" value, which is harmless. `build/hook.js` 248223 bytes; pre-hook unchanged (3.74 kB).

## Risks

- A user pattern such as `id` masks most agent tool values; that is the user's choice and matches exports.
