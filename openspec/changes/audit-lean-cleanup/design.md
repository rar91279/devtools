## Context

Audit file `audit-round-37.md` group D; HEAD `bcc0544f`. `evalHook(method, ...args)` (`sidebar-debug-host.ts` near line 1620) returns `null` when the hook or method is missing and `{ error }` on a throw; `evaluateExpression` returns `{ success: false, error: 'DevTools hook not available' }` and maps exceptions, and `getExpandedValue` returns `null` on failure. Both run through `evalIn`, so the selected frame is already honoured.

## Goals / Non-Goals

**Goals:**
- Less code and fewer files with no visible change.
- One implementation of the workspace-root and open-resource logic.

**Non-Goals:**
- Any change to what Evaluate, expand or Open in editor show.
- Any new dependency.

## Decisions

D1 (audit 12). Grep each name across `src`, `tests`, `e2e`, `docs`; delete those with no use outside their declaration and tests of the declaration. After deleting, run `bun run lint` (tsc) and grep `src/shared/types.ts` exports once more for names that became unused; delete those too.

D2 (audit 13). Move the sidebar's version (it has the guards) into `src/shared/open-resource.ts` (name to match the existing `workspace-root.ts`), exporting `pageScripts`, `detectWorkspaceRoot` with its cache, and `openResource`. `devtools.ts` and `sidebar-debug-host.ts` import it. The existing unit tests of both callers pass unchanged; one unit test for the shared module if none of them covers the guard.

D3 (audit 14). `getExpandedValue` = `this.evalHook<ExpandedValue>('getExpandedDebugValueForId', debugId)` mapped to `null` on `null` or error. `evaluateExpression` = `this.evalHook<ExpressionEvaluation>('evaluateInComponentContext', key, expression)` mapped: `null` to `{ success: false, error: 'DevTools hook not available' }`, `{ error }` to `{ success: false, error }`. Unit tests for the three mappings first (they pin today's results, then stay green).

D4 (audit 15). Grep each CSS class in `src/**/*.html`, `src/**/*.ts` and `tests`, delete unused rules. Remove `tslib` (`bun remove tslib`) and `importHelpers`; `bun run lint` and `bun run build` pass; `bun.lock` has no `private-registry.example`. Confirm `src/images/` is byte-identical to `images/` and unreferenced (vite config, manifest, html), then delete it.

## Risks / Trade-offs

- D4: without `importHelpers` the TypeScript helpers are inlined where needed; the target is modern, so few or none are emitted. Compare `dist/build` sizes before and after in Results.
- D2: the devtools page bundle may grow by the guards; small.

## Results

- D1: eight types and aliases and the four content-script finders deleted with their 15 finder tests; the re-scan of `types.ts` found no further unused export. `docs/team/architecture.md` §4.1 now names the hook object instead of `AureliaHooks`.
- D2: `src/shared/open-resource.ts` exports `pageScripts`, `openResource` and `createWorkspaceRoots()` (`detect(origin)`, `clear()`); the devtools page gains the missing-API guards. New `tests/open-resource.spec.ts` (4 tests). `bun test tests/sidebar-debug-host.spec.ts tests/devtools-panel.spec.ts` together is flaky on the old code too (devtools.ts's navigation listener stays on the shared chrome mock); each file passes alone.
- D3: both methods call `evalHook`; pinning tests run the page code against a fake hook and passed before and after. Only a replaced page hook that throws past `evaluateInComponentContext` now reads `Error: boom` instead of `boom`.
- D4: 11 dead classes removed; `tslib` and `importHelpers` removed (no TypeScript helper appears in `dist/build`); `src/images/` deleted.
- Build sizes (bytes, before -> after): `contentscript.js` 1149 -> 580, `devtools.js` 13366 -> 12782, `devtools-shell-*.js` 480574 -> 479207, `preferences-*.js` 13707 -> 14395 (now holds the shared open-resource module), `panel.css` 72413 -> 71924, `sidebar.css` 34690 -> 34201; `hook.js` 234536, `prehook.js` 3753, `panel.js`, `sidebar.js`, `sources.js`, `background.js`, `detector.js` unchanged. Total 1,231,504 -> 1,228,694.
