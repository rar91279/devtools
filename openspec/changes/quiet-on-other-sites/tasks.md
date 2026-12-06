# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Stand down

- [x] 1.1 `tests/prehook.spec.ts` (fake timers): the five unit scenarios of the delta spec.
- [x] 1.2 Implement D1-D3.

## 2. Bytes

- [x] 2.1 Size check in `tests/prehook.spec.ts` lowered to 3940.
- [x] 2.2 D4; `bun run build` and confirm `dist/build/prehook.js` <= 3940 bytes. Above it: stop, revert, report the size (item moves to round 15).
- [x] 2.3 Unit: `sidebar-debug-host` version fallback reads `__AURELIA_DEVTOOLS_DETECTED_VERSION__` when the hook has no version.

## 3. E2E, docs, build

- [x] 3.1 `e2e/tests/prehook.spec.ts`: `non-aurelia.html`, 4 s after load, no `eventLookup` descriptor and no `__REDUX_DEVTOOLS_EXTENSION__`; the existing Aurelia-page pre-hook checks stay green.
- [x] 3.2 Sync `openspec/specs/page-prehook`; user guide: new "What the extension does on other pages" section and the Known limitations line (design "Copy"); Antora `troubleshooting.adoc`; `architecture.md` drift item.
- [x] 3.3 `bun run build`.
