# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. The UX expert reviews (no visible change expected).

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; results in design.md.

## 2. Build

- [x] 2.1 Components, Services and Resources `onKeydown` stop the propagation of the Find shortcut only (unit per tab: a `document` listener does not see Ctrl+F and does see Ctrl+G; the find field has focus).
- [x] 2.2 E2E: a real-DevTools Ctrl+F focus test in `inspector-devtools.spec.ts`, `services-used-by-devtools.spec.ts` and `resources-devtools.spec.ts`.
- [x] 2.3 `docs/team/backlog.md`: the row "Tab-root Find handlers without `stopPropagation`" marked built.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the three touched e2e specs headless, `HEADED=1` and `SLOW=4`; manual check in real Chrome (checklist).
