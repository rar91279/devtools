# Tasks

Docs plus one unit test. `bun test`, `bun run lint` (zero warnings).

## 1. Check

- [x] 1.1 Unit first (`tests/release-files.spec.ts`): `CHANGELOG.md` has the `package.json` version section; no line matches the change ids under `openspec/changes/archive` or `/R\d+-\d+/`; red.

## 2. Write

- [x] 2.1 `CHANGELOG.md` per D1 and D2; every tab and the Elements pane appear; unit green.
- [x] 2.2 `docs/store/release-notes-2.0.0-rc.1.md` per D3.
- [x] 2.3 D4 pointers.

## 3. Close

- [x] 3.1 Sync spec `release-packaging`; `openspec validate changelog --strict`.
- [x] 3.2 Senior Engineer review (reads every line against the guide wording): changes; the should-fix (release-file test reads CRLF files) fixed in 9741878.
