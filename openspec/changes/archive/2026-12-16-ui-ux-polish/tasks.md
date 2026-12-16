# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched.

## 1. Bugs

- [x] 1.1 Snapshot keeps row types (D1), unit.
- [x] 1.2 Header More actions keys and focus (D2), unit and e2e v1/v2.
- [x] 1.3 Editor hand-over note (D3), unit and e2e assertion.
- [x] 1.4 Router forgets another origin's state (D4), unit and e2e v2 to v1.

## 2. Layout and wording

- [x] 2.1 CSS (D5), chip check marks, run icon, Created mark, captions.
- [x] 2.2 Wording changes, tests and docs follow.

## 3. Check

- [x] 3.1 Deltas synced into `openspec/specs`, user guide and Antora pages, screenshots; `openspec validate ui-ux-polish --strict`.
