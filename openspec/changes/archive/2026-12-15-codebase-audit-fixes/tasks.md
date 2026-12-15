# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. Never assert DOM elements with `toBe`/`toEqual`. No new dependency, permission or manifest change; pre-hook at most 3840 bytes built. Runs after `dev-server-class-locate` (both touch `source-locator.ts`). Commit each finished task.

## 1. Must fix: BigInt, Symbol, non-finite (finding 1)

- [x] 1.1 Real headless DevTools probe (design D1): `inspectedWindow.eval('({a:1n})')`, `({a:NaN})` and a nested `{b:{c:10n}}`; record the answers in Results.
- [x] 1.2 Failing unit tests: `tests/hook-value-preview.spec.ts` expects `'10n'` (replacing the raw-value lock at line 94), `'Symbol(busy)'`, `'NaN'`, `'Infinity'`; Evaluate of `1n + 1n` and `0 / 0` (scenarios of the delta specs), Aurelia 1 component shape too.
- [x] 1.3 Implement D1 in `debug-values.ts` and `install.ts`; 1.2 passes; the non-finite and BigInt edit tests stay green.

## 2. Should fix

- [x] 2.1 Finding 2: failing `findFunction` tests (same text in two scripts, twice in one script), then D2; the existing Open in editor tests stay green.
- [x] 2.2 Finding 3: failing watch tests (two owners, unwatch one, change still pushed; unsubscribe after the last owner; no owner = `default`), then D3 in `src/hook/watch.ts` and every caller (`devtools-shell.ts`, `components-tab.ts`, the debug host) passes its surface; grep `watchComponent`/`unwatchComponent` for every caller.
- [x] 2.3 Finding 4: failing pre-hook test (start then stop leaves `apps` empty; 50 cycles), re-grep users of `hook.apps` indexes, then D4; `bun run build` and record the pre-hook size (at most 3840 bytes).
- [x] 2.4 Finding 5: failing fake-timer tests (changes every 100 ms for 1 s) for the inspector Reactivity reload and the Components tree reload, then D5.
- [x] 2.5 Finding 6: failing debug-host test (`editPluginValue` with `undefined` builds parseable code), then D6.

## 3. Nice to have

- [x] 3.1 Finding 7: failing locator test (malformed reference in script A, valid map in B), then D7.
- [x] 3.2 Finding 8: failing test that decoded lines are `Int32Array` plus a 2-million-segment map with spot-checked positions, then D8; every existing source-map test unchanged; record the heap before and after in Results.

## 4. Lean

- [x] 4.1 Finding 9: confirm `minimum_chrome_version` is still 111, delete the `setExpression` fallback in `src/devtools/devtools.ts` and what only it used; the Elements pane e2e stays green.
- [x] 4.2 Finding 10: delete `getAllInfo` and its test; `grep -rn getAllInfo src tests` is empty.

## 5. Docs and check

- [x] 5.1 Guide and Antora where they name BigInt, Symbol or NaN values or the tree/Reactivity refresh timing.
- [x] 5.2 Fill design Results; sync the delta specs into `openspec/specs`; `openspec validate codebase-audit-fixes --strict`.
