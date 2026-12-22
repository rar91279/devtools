# Tasks

TDD. Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They update e2e specs if a shown word changes (grep the old shape in `e2e/` and `e2e/docs/`). 0 hook bytes. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3. Put the outcome in the first commit body.

## 2. Build

- [x] 2.1 N1 no `none` mark on getter rows (Computed and Reactivity).
- [x] 2.2 N2 no `none` mark on functions, DOM nodes, class instances and injected fields.
- [x] 2.3 N3 Aurelia 1 advice.
- [x] 2.4 N4 accessible description on getter-only Computed rows.
- [x] 2.5 N5 guide and Antora `components.adoc`; specs in sync.

## 3. QA

- [x] 3.1 QA: unit, lint, build; the inspector and reactivity e2e on both fixtures; `computed.png` and `sources-pane.png` re-shot. Round 86 QA 2026-12-22: passed; computed.png and sources-pane.png re-shot (eaf507ca).
