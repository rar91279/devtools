# Tasks

Developers run only the touched spec files and `bun run lint`; QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 5173, 4180, 4181, 4190, 4191. No new dependency, permission or manifest change; no pre-hook source change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1 and 2 on both fixtures; outcome in Results.

## 2. Hook

- [x] 2.1 Unit first ("Publish keeps the click", "Dispatch keeps the click", "Own rows have no cause"), then D1 in `src/hook/message-log.ts`, `src/hook/store.ts`, `src/hook/install.ts`, `src/shared/types.ts`; `bun test tests/hook-*.spec.ts` for the touched files.
- [x] 2.2 `bun run build`: `build/hook.js` bytes in Results; the build bar holds.

## 3. Panel

- [x] 3.1 Unit first ("Link to the Timeline", "No cause" for both tabs), then D2 in the Messaging and Store tabs; `bun test` for the two tab specs.
- [x] 3.2 E2E "Caused by in Chrome" for Messaging and Store on both fixtures (name filters).

## 4. Docs and check

- [x] 4.1 `docs/user-guide.md` (Caused by, Messaging, Store) and the Antora Timeline, Messaging and Store pages; backlog row "Update causes, part 2": the log part built, the rest not and why.
- [x] 4.2 `bun run lint`, `bun x openspec validate log-causes --strict`, `bun run build`.
