# Tasks

Developers run only unit tests, `bun run lint` and `bun run build`; never Playwright. TDD. Compare ids, text and attributes, never DOM elements. The UX expert reviews before the commit of 2.2 to 2.4.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; results in design.md.

## 2. Build

- [x] 2.1 Unit first, then the pure step tree (D1, D7) with the cases of Verify 1; the D8 measurement.
- [x] 2.2 Unit first in `tests/inspector-reactivity.spec.ts`, then `flow-steps` (D2, D3), registered in the three `main.ts` files and in `tests/helpers.ts`.
- [x] 2.3 Reasons and summary (D4, D5).
- [x] 2.4 Move the section (D6); `tests/inspector-view.spec.ts` section order and the Internals title.
- [x] 2.5 e2e updated, not run: `reactivity-devtools`, `reactivity`, `inspector-devtools`, `inspector-layout-devtools`, `not-observed-marks-devtools`, `panel`, `aurelia1-devtools`, `docs/screenshots.spec.ts`; new: open counter's `value` row and read the nested `span · title` under "get doubled" on both fixtures, and the section in the Elements and Sources panes with Internals closed.
- [x] 2.6 Docs: user guide (section list, Reactivity, dotted underline, Troubleshooting) and Antora `components.adoc`, `troubleshooting.adoc`, `aurelia-1.adoc`: "Internals › Reactivity" becomes "Reactivity"; describe the indented steps and their limits. Not `timeline.adoc` (it has no such text).
- [ ] 2.7 UX and DevEx review (still open; the developer only checked still pictures, see design Results) recorded in design.md: light, dark, 280 px, keyboard, wording.

## 3. QA

- [x] 3.1 QA: unit, lint, build; the touched e2e headless, `HEADED=1` and `SLOW=4`; new reactivity screenshots; ponytail review.
