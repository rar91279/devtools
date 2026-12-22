# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They update e2e text in the same commit as each rename (grep the old shape in `e2e/` and `e2e/docs/`). 0 hook bytes. Build after `round-85-followups` 2.1. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-2.

## 2. Build

- [x] 2.1 W1-W3 Resources words (unit and e2e text).
- [x] 2.2 W4 Router History "Page loaded" (unit and e2e text).
- [x] 2.3 Guide and Antora `resources.adoc`, `router.adoc`; specs in sync; leave `timeline.adoc` alone and name it in the round's checklist.

## 3. QA

- [x] 3.1 QA: unit, lint, build; resources-devtools and router e2e on both fixtures; re-shoot `router-history.png`, `resources.png` if it shows the section, and the four timeline shots. Round 86 QA 2026-12-22: passed after the e2e title fix 277c0133; router-history.png and the four timeline shots re-shot (eaf507ca); resources.png does not show the section, kept.
