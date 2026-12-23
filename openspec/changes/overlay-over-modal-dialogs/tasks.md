# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write e2e specs but never run Playwright. TDD.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; results in design.md.

## 2. Build

- [x] 2.1 Unit first in `tests/hook-overlay.spec.ts`: placement into the modal while picking, back to `<html>` after, two modals, a modal that opens later, a dialog removed while picking, a page without `showPopover`; then D1 to D4.
- [x] 2.2 Unit first for `updates.ts`, then D5.
- [x] 2.3 e2e in `e2e/tests/overlay.spec.ts` on the v2 forms page with the real `@aurelia/dialog` modal: highlight on top, pick a component in the dialog, the Close button's handler does not run, Escape cancels and the dialog stays open, Outline updates paints above it (that one in `e2e/tests/update-highlighting.spec.ts`, with a native modal). Written, not run.
- [x] 2.4 Guide and Antora: one sentence where the picker is described. Record the bytes here. hook.js 254,698 -> 255,321 (+623).

## 3. QA

- [ ] 3.1 QA: unit, lint, build; the touched e2e headless, `HEADED=1` and `SLOW=4`; ponytail review.
