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

## Risks

A minifier rename that some code path depends on shows only at run time; the full hook e2e groups on the minified build are the check (and QA runs the full suite on it).
