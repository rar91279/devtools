# Design

## Context

HEAD `23dcbff1` (names binding, lines not). `vite.config.mjs` mode `hook` (:24-31) builds `src/hook/index.ts` as an IIFE with `minify: false`; the prehook mode has `minify: true` (:50) and the main build `minify: production` (:81). `bun run build` runs `vite build --mode hook` (`package.json:42`); `bun run start` runs `watch:hook` (`vite build --watch --mode hook`, :54). The devtools page fetches the hook once (`src/devtools/devtools.ts` `getHookSource` :134) and evaluates it per frame (`installIn` :145); Reload and profile concatenates pre-hook and hook into `injectedScript` (`sidebar-debug-host.ts:418`). e2e loads `dist/build/hook.js` with `addScriptTag` (`e2e/helpers/extension-utils.ts`). The hook's `toString()` and `.name` reads are on page functions and Aurelia objects; `stack-trace.ts` drops frames by the `build/hook.js` URL, not by function names.

## Decisions

**D1 Config.** In mode `hook`: `minify: process.argv.includes('--watch') ? false : 'esbuild'` and `esbuild: { keepNames: true }`. No `sourcemap`. `package.json` scripts unchanged. The `shortcut:` rule does not apply (no known limit).

**D2 Names.** `keepNames` keeps `fn.name` and `class.name` for hook-own functions. First task greps `tests/` and `e2e/tests` for asserts on hook-own function names or messages built from them; any found is listed here and must still pass on the minified build.

**D3 Size check.** An assert next to the pre-hook size check in `e2e/tests/prehook.spec.ts` (or a bun test that reads `dist/build/hook.js` when present and skips otherwise): the built hook is under a byte bar of the measured minified size plus 10% (the number goes here after task 2.2), and installing it in a blank page defines `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__`.

**D4 Architecture.** `architecture.md` §3.2 gains one line: the hook is minified in production builds with `keepNames`, readable under `bun run start`, no source map.

No `types.ts` change; architecture §4 contracts unchanged.

## Measurement

On both fixtures, before (task 1.1) and after (task 4.1): `hook.js` bytes; install time (devtools page `performance.now` around `installIn` until the hook answers, median of 7 fresh pages); page JS heap after install and a forced collection (test-only CDP on the page target: `HeapProfiler.collectGarbage`, `Runtime.getHeapUsage`, median of 7); recording cost with the RC1 method (idle, Timeline, Profiler recording, Profiler with the track); Reload and profile start-to-first-row time. Done when bytes and page heap drop and nothing else rises beyond noise.

## Results

Measured 2026-12-09, same hour, `e2e/tests/hook-size.spec.ts` with `HOOK_MEASURE=1`. Three builds of the same source were swapped into `dist/build/hook.js` in turn (A, B, C, A, B, C): A the starting commit (unminified), B this change (minified, `keepNames`), C minified without `keepNames` (for comparison only, not shipped). Install time is page `performance.now` around an indirect `eval` of the hook source on a fresh fixture page, median of 7; page heap is `Runtime.getHeapUsage` after `HeapProfiler.collectGarbage`, median of 7 (identical in every run). Recording cost is the RC1 method in real DevTools with the panel open: 500 counter clicks, median of 7. Reload and profile is the time from the click until the status reports a first activity, median of 5; the status ticks once a second, so this number only shows a gross regression.

| | A unminified | B minified + `keepNames` | C minified, no `keepNames` |
| --- | --- | --- | --- |
| `hook.js` bytes | 465 104 | 245 387 (-47%) | 227 038 |
| Install, Aurelia 2 | 21.0 / 20.6 ms | 22.6 / 22.7 ms | 20.6 / 20.8 ms |
| Install, Aurelia 1 | 21.2 / 21.1 ms | 22.7 / 22.6 ms | 21.3 / 22.1 ms |
| Page heap, Aurelia 2 | 5.35 MB | 5.02 MB (-0.33) | 4.84 MB |
| Page heap, Aurelia 1 | 4.78 MB | 4.46 MB (-0.32) | 4.28 MB |
| v2 idle / Timeline / Profiler | 4.6-5.4 / 8.1-9.0 / 4.9-5.5 ms | 5.0-5.2 / 8.3-8.4 / 5.8-6.2 ms | 5.7-6.2 / 7.4-9.7 / 5.0-5.3 ms |
| v1 idle / Timeline / Profiler | 5.0-5.2 / 12.7-13.3 / 4.4-7.0 ms | 5.1-6.1 / 13.2-15.5 / 6.1-6.7 ms | 5.2-6.5 / 12.9-13.9 / 6.2-6.5 ms |
| Reload and profile, v2 / v1 | 1053-1057 / 1038-1044 ms | 1053-1057 / 1042-1051 ms | 1054-1058 / 1048-1059 ms |

Bytes and page heap drop; recording cost and Reload and profile stay within run noise. Install time rises by about 1.6 ms (8%) with `keepNames` and not without it: the `__name` helper runs `Object.defineProperty` for every named function and class as it is created. Without `keepNames` the hook would also be 0.18 MB lighter in the page. D2 found no hook code or test that depends on the hook's own names, so dropping `keepNames` is safe as far as the tests show; the recorded default keeps it, and the choice is a backlog notes row for the project owner.

**Byte bar (D3):** 270 000 bytes (245 387 + 10%).

**D2 result:** no test in `tests/` or `e2e/tests` asserts a hook-own function or class name. The `.name` and `toString()` reads in `src/hook` are all on page functions and Aurelia objects; the stack strings in `tests/hook-message-log.spec.ts`, `tests/hook-origins.spec.ts` and `tests/stack-trace.spec.ts` are literals, and hook frames are dropped by the `hook.js` URL.

**Build finding:** with `keepNames`, esbuild puts its `__defProp`/`__name` helpers above the IIFE, and Vite's helper move (`injectEsbuildHelpers`) only finds a named IIFE (`var X = function(){`); the hook's IIFE has no name, so the helpers became page globals (`Bd`, `n`). A `generateBundle` plugin (`wrapHook` in `vite.config.mjs`) wraps the whole file in one more arrow IIFE, and the size check asserts the hook adds no page global other than `__AURELIA_DEVTOOLS_*`.

**Flake seen:** the `HOOK_MEASURE` real-DevTools run failed 2 of about 22 times on a poll in its own Reload and profile helper (not reproduced in 11 more runs); `reload-and-record-devtools.spec.ts` passed 3 of 3 on the minified hook.

## Risks

A minifier rename that some code path depends on shows only at run time; the full hook e2e groups on the minified build are the check (and QA runs the full suite on it).
