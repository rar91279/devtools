# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. 0 hook bytes. The UX expert reviews before the commit.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-5; results in design.md.

## 2. Build

- [x] 2.1 Unit first in `tests/property-list.spec.ts`, then the name click (D1) and the cursor (D2).
- [x] 2.2 One e2e test (a name click expands an object row in the panel Components tab) in the existing inspector or property e2e spec. Built in `e2e/tests/inspector-devtools.spec.ts`, both fixtures.
- [x] 2.3 Docs: user guide (Inspector: "Click a name or the arrow to open an object") and the Antora inspector page.
- [x] 2.4 UX expert review recorded in design.md.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the touched e2e spec headless, `HEADED=1` and `SLOW=4`, both fixtures; ponytail review.
