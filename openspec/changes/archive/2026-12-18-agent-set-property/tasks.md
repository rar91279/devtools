# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint`; QA runs the full suite once. Never `HEADED`; never start, stop or reuse the user servers on 5173, 4180, 4181, 4190, 4191. No dependency, permission, manifest, content-script or pre-hook change; `e2e/fixtures/aurelia-app/package.json` is never edited, staged or committed; no git worktrees. Commit each finished task.

## 1. Verify first

- [x] 1.1 Design D4: in `e2e/tests/agent-tools-devtools.spec.ts`, with the inspector showing `counter`, run the hook's `setPropertyById` from the page on both fixtures; record whether the inspector shows the new value in Results.

## 2. Tool

- [x] 2.1 Design D1-D3: failing unit tests in `tests/hook-agent-tools.spec.ts` (discovery lists four tools, unknown id, unknown name, hidden name, hidden key inside the value, hiding off, success calls `set` once); then the tool and the `set` dep in `src/hook/agent-tools.ts` and `src/hook/install.ts`. Record `build/hook.js` bytes before and after (budget 400).
- [x] 2.2 The "Set a value" e2e scenario on both fixtures in `e2e/tests/agent-tools-devtools.spec.ts`.

## 3. Docs

- [x] 3.1 Design D5: the group description; `docs/user-guide.md` "Agent tools (experimental)" (four tools, what the write tool refuses, "No tool changes the app" goes), the Antora `agent-tools.adoc`, the Hide values settings row ("unwritable" for the agent tools).

## 4. Check

- [x] 4.1 `bun run lint`, `bun x openspec validate agent-set-property --strict`, `bun x playwright test --config=e2e/playwright.config.ts "agent tools"`, `bun run build`; sync `openspec/specs/agent-tools/spec.md`.
