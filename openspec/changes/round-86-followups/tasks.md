# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. Commit each finished task; hook commit bodies give the bytes.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-5; write the results into design.md.

## 2. Build

- [x] 2.1 F1 split pane key step from one current measurement (unit: stale observer size, the first ArrowDown moves 16 px; `aria-valuenow` follows). profiler:380 needs no change.
- [x] 2.2 F2 live page load title on Aurelia 2 and Aurelia 1 (unit: first navigation before start is "Page loaded at /old-users → /users/1"; a navigation after start stays "Navigated to"; no second page load row). Update `reload-and-record-devtools.spec.ts` and the specs that read "Navigated to /users/2" after Reload and record; grep `e2e/` and `e2e/docs/` for the old title. Guide and Antora Timeline words if they name it, except `docs/antora/modules/ROOT/pages/timeline.adoc` (the user's work, not touched; noted for the user).
- [x] 2.3 F3 Services read number (unit: a late answer of a timed-out read does not replace the newer list or selection).
- [x] 2.4 F4 `placeOf` in plain code (existing message-log unit tests stay green; hook.js not larger).
- [x] 2.5 F5 `kindTagged` copy (unit: the input row still has `observe: 'none'` after the call).

## 3. QA

- [x] 3.1 QA: unit, lint, build; profiler:380 once with `HEADED=1` and once with `SLOW=4`; router-devtools and reload-and-record-devtools headless, `HEADED=1` and `SLOW=4`, both fixtures; services-tab specs and services-first-visit on Aurelia 1 x3; bytes. When this passes, also tick 3.1 of `flaky-product-causes` (D2). Round 87 QA 2026-12-22: passed. Unit 4,628 after b43d6ff9, lint, build; profiler:380 passes with HEADED=1 and with SLOW=4 (D2 fixed); router-devtools and reload-and-record-devtools pass headless, HEADED=1 and SLOW=4 on both fixtures, router:185 included (D3 fixed); services-tab specs pass in all three modes; services-first-visit Aurelia 1 three times passed; hook.js 259,641, hook-plugins.js 16,707, pre-hook 3,714.
