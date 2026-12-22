# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; results in design.md.

## 2. Build

- [x] 2.1 Profiler: a second Record click, Ctrl+E or Reload and profile while a start is pending is ignored; a failed start clears the pending state (unit first).
- [x] 2.2 E2E: one Ctrl+F focus helper in `e2e/helpers/devtools-cdp.ts`, used by `inspector-devtools.spec.ts`, `resources-devtools.spec.ts` and `services-used-by-devtools.spec.ts`.
- [x] 2.3 `docs/team/backlog.md`: the two round 89 rows marked built.

## 3. QA

- [x] 3.1 QA: unit, lint, build; profiler-devtools and the three touched e2e specs headless, `HEADED=1` and `SLOW=4`; ponytail review.
