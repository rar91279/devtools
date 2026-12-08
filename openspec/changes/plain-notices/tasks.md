# Tasks

TDD. `bun test`, `bun run lint` (zero warnings), `bun run build`; e2e headless, never `HEADED`, never ports 4180/4181. `dist/build/prehook.js` byte-identical.

## 1. Check

- [x] 1.1 D0: list which parts round 21's slot already changed; drop them here (note it in the commit body). Done by `round-20-leftovers`: Messaging (`1d99a82`, notice and flag deleted) and both popups (`063594e`); dropped here.
- [x] 1.2 D1: list every path that can set Messaging `unsupported` in this build; decide delete or reword. None: deleted in `1d99a82`.

## 2. Notices

- [x] 2.1 Unit first for the Messaging delta scenarios; implement D1. Dropped (D0).
- [x] 2.2 Unit first for "router-direct"; implement D2.
- [x] 2.3 E2E first in `popup.spec.ts` for both fixtures; implement D3. Dropped (D0); `popup.spec.ts` already asserts the texts.
- [x] 2.4 D4 grep; each visible "pending" replaced with a unit assertion where the text is tested. No visible "pending" left: badges read "activating", the toggle and inspector "Still activating"; the badge filter alias `pending` and class names stay internal.
- [x] 2.5 `grep -rn "Not supported in this version\|side pane" src` is empty.

## 3. Docs and close

- [x] 3.1 User guide (Install, Router, Messaging) and Antora pages with the new texts. Only the Router texts changed (`router.adoc`, user guide Aurelia 1 section).
- [x] 3.2 Docs screenshots: regenerate only images that show a changed text; the rest unchanged. None: no screenshot shows the router-direct notice.
- [x] 3.3 Sync specs; `openspec validate plain-notices --strict`.
- [x] 3.4 Senior Engineer review: approve, 2 findings, none actionable.
