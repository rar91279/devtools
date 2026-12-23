# Tasks

Developers run only unit tests, `bun run lint` and `bun run build`; never Playwright. GitHub is read-only.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; results in design.md.

## 2. Fix

- [x] 2.1 U1 and U2 (D1, D2).
- [x] 2.2 Full unit suite three times: default order, CI order, reversed order. 0 failures each.
- [x] 2.3 E1 and E2 (D3, D4); E3 (D5) or a backlog row.
- [x] 2.4 Correct the round 91 backlog row for `agent-tools-devtools:155` with E1's cause.

## 3. QA

- [x] 3.1 QA: the unit suite in CI order; the three specs headless `--repeat-each=3`, `HEADED=1` and `SLOW=4`; ponytail review.
