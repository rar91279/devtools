# Tasks

TDD. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. `dist/build/prehook.js` byte-identical.

## 1. Check

- [ ] 1.1 D0: list which parts round 21's slot already changed; drop them here (note it in the commit body).
- [ ] 1.2 D1: list every path that can set Messaging `unsupported` in this build; decide delete or reword.

## 2. Notices

- [ ] 2.1 Unit first for the Messaging delta scenarios; implement D1.
- [ ] 2.2 Unit first for "router-direct"; implement D2.
- [ ] 2.3 E2E first in `popup.spec.ts` for both fixtures; implement D3.
- [ ] 2.4 D4 grep; each visible "pending" replaced with a unit assertion where the text is tested.
- [ ] 2.5 `grep -rn "Not supported in this version\|side pane" src` is empty.

## 3. Docs and close

- [ ] 3.1 User guide (Install, Router, Messaging) and Antora pages with the new texts.
- [ ] 3.2 Docs screenshots: regenerate only images that show a changed text; the rest unchanged.
- [ ] 3.3 Sync specs; `openspec validate plain-notices --strict`.
- [ ] 3.4 Senior Engineer review.
