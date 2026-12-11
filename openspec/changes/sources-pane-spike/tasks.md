# Tasks

The spike ships nothing. E2E headless, never `HEADED`, never ports 4180/4181. No `chrome.debugger` in product code; CDP pausing only from the test.

## 1. Baseline

- [x] 1.1 Build the starting commit and record the `dist/` file hashes (the byte-identical check of 4.2). Built `55864b7b`; 25 files hashed (sha256, outside the repo).
- [x] 1.2 Failing spike e2e first: it pauses the v2 fixture in a component method (D2) and expects the spike pane's hook read; it fails because no pane exists. It failed at the missing "Aurelia" tab in Sources.

## 2. Spike

- [x] 2.1 Test-only registration of a Sources sidebar pane (D1).
- [x] 2.2 Answer Q1-Q4 on the v2 fixture (D3); evidence in `design.md`.
- [x] 2.3 The same on the v1 fixture. Spike e2e 6/6 (`--repeat-each=3`, both fixtures).

## 3. Decision

- [x] 3.1 Go or no-go by D4 in `design.md`; on go, the round 34 item 1 build plan (surface, compact inspector, empty state, what refreshes at a pause) in `design.md` and the roadmap round 34 proposal.
- [x] 3.2 Record the decision on `backlog.md` #89 (no-go: the row's closing reason; go: "build in round 34 item 1").

## 4. Close

- [x] 4.1 Remove the spike registration and flag; keep the spike e2e only if it guards the round 34 build, else remove it. Removed: it drives a throwaway page the round 34 surface replaces, so it would only fail in the suite. The round 34 e2e reuses its method (design.md Results).
- [x] 4.2 `bun run build`; `dist/` byte-identical to 1.1 except docs. All 25 hashes identical.
- [x] 4.3 `openspec validate sources-pane-spike --strict`.
- [ ] 4.4 Senior Engineer code-quality review; fix should-fix findings.
