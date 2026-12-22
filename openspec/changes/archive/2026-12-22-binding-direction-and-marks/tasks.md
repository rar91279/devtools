# Tasks

TDD. Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They update e2e specs for moved groups (grep the shape in `e2e/` and `e2e/docs/`). Hook at most +40 bytes, only if Verify 1 requires it. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3.

## 2. Build

- [x] 2.1 B1 and B2: fromView under Comes from, and the "Written by the view" title (unit for both).
- [x] 2.2 B3: accent edge and `aria-description` (unit for the attribute; the spacing spec stays green).
- [x] 2.3 Guide and Antora (Reactivity, Template); specs in sync.

## 3. QA

- [x] 3.1 QA: unit, lint, build; reactivity and element-own-bindings e2e on both fixtures; `reactivity.png` re-shot. Round 86 QA 2026-12-22: passed; reactivity.png re-shot (eaf507ca).
