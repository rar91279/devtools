# Tasks

Developers write and update e2e specs but never run Playwright; they run `bun run lint` (which type-checks `e2e/`) and `bun run build`. QA runs the specs.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3: the call table with its class (a), (b) or (c), in design.md Results.

## 2. Build

- [ ] 2.1 Profiler and Performance track specs.
- [ ] 2.2 Update highlighting specs.
- [ ] 2.3 Panel, detection, content script and reload-and-record specs.
- [ ] 2.4 The remaining files; every kept wait has a comment; count before and after in the Results.
- [ ] 2.5 Unit check in `tests/devex.spec.ts`: every `waitForTimeout` under `e2e/tests` has a comment on the line before (written first, failing, then green after 2.1-2.4).

## 3. QA

- [ ] 3.1 QA: every touched file headless, `HEADED=1` and `SLOW=4` (both fixtures where the file runs both); full suite in the round run.
