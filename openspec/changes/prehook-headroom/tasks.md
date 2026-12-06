# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. One version source (D1)

- [ ] 1.1 `tests/contentscript.spec.ts`: replace "uses __AURELIA_DEVTOOLS_VERSION__ when DETECTED_VERSION not set" with: only `__AURELIA_DEVTOOLS_VERSION__ = 2` set, `getAureliaInstance` falls back to `detectAureliaVersion()`. Unit for the debug host's detection eval: `hook.version` wins, then `__AURELIA_DEVTOOLS_DETECTED_VERSION__`, then `null`.
- [ ] 1.2 Remove every write and read of `__AURELIA_DEVTOOLS_VERSION__` in `src/` and in tests that set it; `grep -rn __AURELIA_DEVTOOLS_VERSION__ src tests` is empty.
- [ ] 1.3 E2E `detection.spec.ts`: with the panel open on the v2 fixture, `'__AURELIA_DEVTOOLS_VERSION__' in window` is false (the one place the name may appear, as a string in this test).

## 2. Stand-down once (D3)

- [ ] 2.1 Unit (`tests/prehook*.spec.ts`, fake timers): plain page, `load`, 3000 ms (stand-down); the page then assigns its own `__REDUX_DEVTOOLS_EXTENSION__`; an opt-out event makes the pre-hook tear down; the page's value is still there and `Object.prototype` has no `eventLookup` descriptor.
- [ ] 2.2 Implement D3.

## 3. Bytes (D2, D4)

- [ ] 3.1 Set the size test in `e2e/tests/prehook.spec.ts` to 3840 (fails first).
- [ ] 3.2 Apply D2 step by step, `bun run build` after each, and note the size per step in the commit body.
- [ ] 3.3 `bun test` (all `page-prehook` unit scenarios) and e2e `prehook.spec.ts`, `detection.spec.ts`, `store-devtools.spec.ts` (time travel from startup, v2) and `aurelia1-devtools.spec.ts` (version 1 shown) green.

## 4. Docs

- [ ] 4.1 Sync `openspec/specs/page-prehook` and `openspec/specs/aurelia-detection`; architecture §6 budget line for the pre-hook reads 3840; roadmap item 1 notes the reached size.
