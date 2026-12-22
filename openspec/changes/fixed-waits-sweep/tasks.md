# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. Lowest priority of round 87: built only if the items before it are done.

## 1. Verify

- [x] 1.1 Design "Verify first" 1 and 2, results written into design.md.

## 2. Build

- [x] 2.1 Condition waits in `sidebar.spec.ts`.
- [x] 2.2 Condition waits in `plugins-devtools.spec.ts`, `aurelia1-devtools.spec.ts` and `console-references-devtools.spec.ts`.
- [x] 2.3 Highlight frame fix, only if Verify 2 shows the wait (unit test first). Not needed: Verify 2 found no wait.

## 3. QA

- [ ] 3.1 QA: the four specs headless, once with `HEADED=1` and once with `SLOW=4`; the count of `waitForTimeout` before and after.
