# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Investigation

- [x] 1.1 Throwaway e2e with CDP heap snapshots on both fixtures: retaining paths of `HomePage`/`AboutPage` after a route round trip; `queryObjects` against `HeapProfiler.collectGarbage` and allocation pressure (results in proposal.md). Spec deleted.

## 2. Hook

- [x] 2.1 Message log: weak payloads (D1).
- [x] 2.2 Leak check: `collectLeakGarbage` (D2), `selected` (D3), `path` (D4), `className` (D5), weak log (D6).
- [x] 2.3 Memory counts: `componentNames` (D7).

## 3. Panel

- [x] 3.1 Debug host: pressure loop before `LEAK_FINISH`, `$0` passed.
- [x] 3.2 Leak check words (reasons, no reason, log title).
- [x] 3.3 Memory tab summary line.

## 4. E2E, docs, build

- [x] 4.1 E2E: route round trip reports no leak (v2, v1); Memory summary line.
- [x] 4.2 Sync specs; user guide "Memory tab"; Antora `memory.adoc`; screenshots.
- [x] 4.3 `bun run build`.
