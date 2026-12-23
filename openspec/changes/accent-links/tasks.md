# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. 0 hook bytes. The UX expert reviews light and dark before the commit.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-2; results in design.md.

## 2. Build

- [ ] 2.1 Unit first, then one shared link rule in `base.css` and the Settings rule removed (D1).
- [ ] 2.2 E2E: the dark-mode colour check in the existing not-found or ui-states spec.
- [ ] 2.3 UX expert review recorded in design.md.

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the touched e2e spec headless, `HEADED=1` and `SLOW=4`; ponytail review.
