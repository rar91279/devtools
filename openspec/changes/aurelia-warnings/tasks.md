# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Hook

- [x] 1.1 `tests/hook-warnings.spec.ts`: the three prefixes match, `hello` does not; the original is called first, once, with the same arguments and its return value comes back; a throw in our part does not reach the caller; the same text twice gives one row with `count: 2`; the 201st distinct text is dropped and counted; teardown restores the original, but not a later replacement by the page.
- [x] 1.2 Implement D1, D2, D4; wire into `install.ts`, `timeline.ts` and `devtools-optout.ts`.

## 2. Timeline tab

- [x] 2.1 Timeline tab unit: Warnings chip on v1 and v2 with the exact title; row title with " (2×)"; detail "Printed 2 times" and the stack list; all five chips off shows "All layers are off." (compare text and attributes, never DOM elements with `toBe`).
- [x] 2.2 Implement D3 with the existing `--warn` token.

## 3. Fixtures, e2e

- [x] 3.1 v2 fixture: button "Warn twice" calling `console.warn('[DEV:aurelia] Fixture warning: ' + 'check')` twice; rebuild `dist` and `dist-prod`. v1 fixture: the same through `LogManager.getLogger('fixture').warn('Fixture warning')`; rebuild. Normalise any changed fixture `bun.lock` (no private-registry.example URLs).
- [x] 3.2 E2E v2: press Warn twice: the Warnings layer lists one row ending in "(2×)". E2E v1: one row.

## 4. Docs, build

- [x] 4.1 Sync `openspec/specs/timeline-recording`, `timeline-tab-ui`; user guide "Timeline tab" (Warnings layer; dev builds only); Antora `timeline.adoc`; regenerate the Timeline screenshot.
- [x] 4.2 `bun run build`.
