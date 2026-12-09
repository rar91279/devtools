# Tasks

TDD: write the failing test first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Run `tests/shortcuts.spec.ts`.

## 1. Check

- [ ] 1.1 Failing unit tests "Find keys" for `isFindShortcut`.
- [ ] 1.2 `isFindShortcut` in `src/shared/shortcuts.ts` (D1).

## 2. Handlers

- [ ] 2.1 Failing unit tests "Slash in Components" and "Slash in the Timeline" (focus moves, default prevented) and one for the inspector filter.
- [ ] 2.2 The eight handlers call `isFindShortcut` (D2).
- [ ] 2.3 `SHORTCUTS` row and `shortcuts.adoc` (D3); `tests/shortcuts.spec.ts` green.

## 3. E2E

- [ ] 3.1 "Slash on a tree row" and "Slash on the Timeline list" on the v2 fixture; the Components case once on the v1 fixture.

## 4. Docs and close

- [ ] 4.1 Guide Keyboard shortcuts, Antora `shortcuts.adoc`.
- [ ] 4.2 `openspec validate find-slash-key --strict`.
- [ ] 4.3 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.4 `bun run build` so `dist/` is current.
