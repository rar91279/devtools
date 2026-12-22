# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. The UX expert reviews (no visible change expected).

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; results in design.md.

## 2. Build

- [x] 2.1 Timeline, Profiler and Memory window listeners in the capture phase, stopping only handled keys (unit: a `document` listener does not see a handled shortcut and does see an unhandled one).
- [x] 2.2 Inspector and property list the same, both surfaces (unit: the log shortcut on a focused row logs the row once and not the component).
- [x] 2.3 E2E: Ctrl+F and Ctrl+E focus tests in the Timeline, Profiler and Memory real-DevTools specs.

## 3. QA

- [x] 3.1 QA: unit, lint, build; the touched e2e specs headless, `HEADED=1` and `SLOW=4`; manual check in real Chrome (checklist). Round 88 QA 2026-12-22: unit, lint and build pass; timeline-navigation-devtools, profiler-devtools and memory-devtools pass headless, HEADED=1 and SLOW=4 (real DevTools, Ctrl+E and Ctrl+F); the hand check in real Chrome (DevTools Find bar stays closed) is on the round 88 manual checklist.
