# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit body.

## 2. Memory (M2, M3)

- [x] 2.1 Unit first ("Header", "Collapse and record"), then D1 in `memory-tab.ts|html|css`; update `tests/memory-tab.spec.ts:287`.
- [x] 2.2 D2 per Verify-first 1 in `memory-tab.html|css`; e2e "Place" (written, not run) in `memory-creations-devtools` or the Memory devtools spec.

## 3. Router History (RT3)

- [x] 3.1 Unit first ("Title"), then D3 in `router-tab.html`.

## 4. Messaging Subscribers (MS1)

- [x] 4.1 Unit first ("No owner known", "Owner known"; update "gives the subscriber list a header and hides Owner"), then D4 in `messaging-tab.ts|html`; adjust `table-columns-devtools` (written, not run) to the header the fixture shows.

## 5. Validation (V1)

- [x] 5.1 Unit first ("Validated header"), then D5 in `validation-tab.html`.

## 6. Docs

- [x] 6.1 `docs/user-guide.md` and Antora `memory` ("Where objects are created" section, Columns button), `router` (History Details title), `messaging` (Owner or Subscribed at), `validation` (Validated); alt text that names "Ran" or the uppercase heading.

## 7. QA

- [x] 7.1 QA: unit, lint, build; Memory creations, table columns, Router, Messaging and Validation e2e on both fixtures; screenshot run (`memory*.png`, `router-history.png`, `messaging-subscribers.png`, `validation.png`).
- [x] 7.2 The user's manual check: Memory section header and Columns button in light and dark; a long History Details on hover; Messaging Subscribers header on a name with and without owners; Validation "Validated". **Closed 2026-12-24.** Overruled: later rounds changed the Memory header and Messaging, and round 95 changes Memory again.
